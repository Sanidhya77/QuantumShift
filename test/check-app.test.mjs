import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { decodeProtectedHeader, decodeJwt } from 'jose';
import { createIssuer } from '../src/check/issuer.mjs';
import { checkApp } from '../src/check/run.mjs';
import { explain } from '../src/check/advice.mjs';
import { reportPath } from '../src/check/decide.mjs';
import { parseTarget } from '../src/check/target.mjs';
import * as both from '../examples/apps/both.mjs';
import * as rsaOnly from '../examples/apps/rsa-only.mjs';
import * as strict from '../examples/apps/strict.mjs';
import * as smallHeaders from '../examples/apps/small-headers.mjs';
import * as careless from '../examples/apps/careless.mjs';
import * as cached from '../examples/apps/cached.mjs';
import * as keepsOld from '../examples/apps/keeps-old.mjs';

const quick = {every:20, limit:400};

test('a report names the page, and hides the parts that look like a login, a key or a person', ()=>{
  for (const [path,shown] of [['/','/'],['/api/orders','/api/orders'],['/api/orders?login=x#y','/api/orders'],['/v2/users/42/settings','/v2/users/42/settings'],['/admin/customer-invoices-overview','/admin/customer-invoices-overview'],
    ['/reset/9f86d081884c7d65','/reset/[hidden]'],['/s/q7Zk2v9XwB4tLm8RcY1n/edit','/s/[hidden]/edit'],['/u/anna@example.com','/u/[hidden]'],['/u/anna%40example.com','/u/[hidden]'],['/k/550e8400-e29b-41d4-a716-446655440000','/k/[hidden]'],
    ['/a;token=abc/b','/[hidden]/b'],['/x/%E0%A4%A','/x/[hidden]']]) assert.equal(reportPath('http://127.0.0.1:3000'+path),shown);
  assert.equal(reportPath('not an address'),'[unknown page]');
});
async function issuerFor(t, options={}) {
  const issuer = await createIssuer({port:0, ...options});
  t.after(()=>issuer.close());
  return issuer;
}
async function appFor(t, sample, issuer) {
  const app = await sample.start({port:0, jwksUrl:issuer.settings.jwksUrl, issuer:issuer.settings.issuer, audience:issuer.settings.audience});
  t.after(()=>app.close());
  return app;
}
async function plain(t, handler) {
  const server = createServer(handler).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.close(); server.closeAllConnections();});
  return 'http://127.0.0.1:'+server.address().port+'/api/me';
}
async function finish(url, issuer, mode='both', wait=quick, signal) {
  const events = [];
  for await (const event of checkApp({target:parseTarget(url), issuer, mode, wait, signal})) events.push(event);
  return {events, result:events.at(-1).result};
}
const statuses = result => result.checks.map(c=>c.status);
const results = result => result.checks.map(c=>c.result);

test('two transient refusals cannot prove the new list was adopted', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, rsaOnly, issuer);
  let interruptions = 0;
  const url = await plain(t, async (q,r)=>{
    const authorization = q.headers.authorization;
    if (!authorization) return r.writeHead(401).end();
    const {kid} = decodeProtectedHeader(authorization.slice(7));
    if (issuer.names().length>1) {
      await (await fetch(issuer.settings.jwksUrl)).text();
      if (kid.startsWith('spare') || interruptions++<2) return r.writeHead(401).end();
    }
    r.writeHead((await fetch(app.url,{headers:{authorization}})).status).end();
  });
  const {result} = await finish(url,issuer,'rsa');
  assert.equal(result.verdict,'NOT_PROVEN');
  assert.equal(result.usedAfter,null);
});

test('the app check exercises a list with the new key first', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t,rsaOnly,issuer);
  const url = await plain(t,async (q,r)=>{
    const {keys} = await (await fetch(issuer.settings.jwksUrl)).json();
    const authorization = q.headers.authorization;
    if (!authorization || keys[0].alg==='ML-DSA-44') return r.writeHead(401).end();
    r.writeHead((await fetch(app.url,{headers:{authorization}})).status).end();
  });
  const {result} = await finish(url,issuer,'rsa');
  assert.equal(result.verdict,'NOT_READY');
  assert.equal(result.checks[1].status,401);
  // The same app works with the new key last, so the advice names the order and the quick fix.
  assert.equal(result.newKeyLast,'works');
  const {headline,steps} = explain(result);
  assert.match(headline,/when the new key comes first/);
  assert.match(steps[0].join(' '),/new key last/);
});

test('an app that refuses both orders is told that the order does not help', async t=>{
  const issuer = await issuerFor(t);
  const {result} = await finish((await appFor(t,strict,issuer)).url,issuer,'rsa');
  assert.equal(result.newKeyLast,'fails');
  assert.match(explain(result).summary,/first or last/);
  assert.match(explain(result).steps[0][0],/Update the login library/);
});

test('without a new look at the list, the report does not guess about the order', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t,rsaOnly,issuer);
  let broken = false;
  // This one fails on the first list with the new key and never reads another.
  const url = await plain(t,async (q,r)=>{
    const authorization = q.headers.authorization;
    if (!authorization || broken) return r.writeHead(401).end();
    const {keys} = await (await fetch(issuer.settings.jwksUrl)).json();
    if (keys[0].alg==='ML-DSA-44') { broken = true; return r.writeHead(401).end(); }
    r.writeHead((await fetch(app.url,{headers:{authorization}})).status).end();
  });
  const {result} = await finish(url,issuer,'rsa');
  assert.equal(result.verdict,'NOT_READY');
  assert.equal(result.newKeyLast,null);
  assert.match(explain(result).summary,/could not test/);
});

test('a passing app is not asked about the order', async t=>{
  const issuer = await issuerFor(t);
  const {result} = await finish((await appFor(t,rsaOnly,issuer)).url,issuer,'rsa');
  assert.equal(result.verdict,'READY');
  assert.equal(result.newKeyLast,null);
});

for (const control of ['expired','fake']) test('both mode checks the new signer for '+control+' logins', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t,both,issuer);
  const url = await plain(t, async (q,r)=>{
    const authorization = q.headers.authorization;
    if (!authorization) return r.writeHead(401).end();
    const {status} = await fetch(app.url,{headers:{authorization}});
    const token = authorization.slice(7);
    const expired = decodeJwt(token).exp < Date.now()/1000;
    const missed = status===401 && decodeProtectedHeader(token).alg==='ML-DSA-44' && expired===(control==='expired');
    r.writeHead(missed ? 200 : status).end();
  });
  const {result} = await finish(url, issuer);
  assert.equal(result.verdict,'NOT_READY');
  const row = result.checks.find(c=>c.id===control);
  assert.equal(row.result,'fail');
  assert.equal(row.alg,'ML-DSA-44');
});

// Expected values come from the trial recorded in design/BUILD_BRIEF.md, before this engine existed.
for (const [name, sample, codes, expected, verdict] of [
  ['both', both, [200,200,200,200,401,401], ['pass','pass','pass','pass','pass','pass'], 'READY'],
  ['rsa-only', rsaOnly, [200,200,401,200,401,401], ['pass','pass','fail','pass','pass','pass'], 'NOT_READY'],
  ['strict', strict, [200,401,401,401,401,401], ['pass','fail','fail','pass','unproven','unproven'], 'NOT_READY'],
  ['small-headers', smallHeaders, [200,200,431,431,401,401], ['pass','pass','fail','fail','pass','pass'], 'NOT_READY'],
  ['careless', careless, [200,200,200,200,200,200], ['pass','pass','pass','pass','fail','fail'], 'NOT_READY']
]) test('sample app '+name+' gives the recorded answers', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, sample, issuer);
  const {result} = await finish(app.url, issuer);
  assert.deepEqual(statuses(result), codes);
  assert.deepEqual(results(result), expected);
  assert.equal(result.verdict, verdict);
});

test('an app that should not accept the new login yet is ready when it refuses it and keeps RSA working', async t=>{
  const issuer = await issuerFor(t);
  const skips = await finish((await appFor(t, rsaOnly, issuer)).url, issuer, 'rsa');
  assert.equal(skips.result.verdict, 'READY');
  const accepts = await finish((await appFor(t, both, issuer)).url, issuer, 'rsa');
  assert.equal(accepts.result.checks[2].result, 'fail');
  const breaks = await finish((await appFor(t, strict, issuer)).url, issuer, 'rsa');
  assert.deepEqual(results(breaks.result), ['pass','fail','unproven','pass','unproven','unproven']);
});

test('an app that still holds the old key list never passes', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, cached, issuer);
  const {result, events} = await finish(app.url, issuer);
  assert.deepEqual(results(result), ['pass','unproven','unproven','unproven','unproven','unproven']);
  assert.equal(result.verdict, 'NOT_PROVEN');
  assert.ok(events.some(e=>e.type==='waiting' && e.for==='new-list'));
  assert.deepEqual(statuses(result).slice(1), [null,null,null,null,null]);
});

test('restarting the test copy during the wait lets the run continue', async t=>{
  const issuer = await issuerFor(t);
  let app = await cached.start({port:0, jwksUrl:issuer.settings.jwksUrl, issuer:issuer.settings.issuer, audience:issuer.settings.audience});
  const port = Number(new URL(app.url).port);
  let restarted = false;
  const events = [];
  for await (const event of checkApp({target:parseTarget(app.url), issuer, mode:'both', wait:{every:20,limit:5000}})) {
    events.push(event);
    if (event.type==='waiting' && event.for==='new-list' && !restarted) {
      restarted = true;
      await app.close();
      app = await cached.start({port, jwksUrl:issuer.settings.jwksUrl, issuer:issuer.settings.issuer, audience:issuer.settings.audience});
    }
  }
  await app.close();
  assert.ok(restarted);
  assert.equal(events.at(-1).result.verdict, 'READY');
  // The plan needs to know that this app did not use the new list by itself at once.
  assert.ok(events.at(-1).result.usedAfter>=20);
});

// Reading the list is not enough. Some apps fetch it, fail to understand it and carry on with the old one until they restart.
test('an app that fetches the new list but keeps using the old one never passes', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, keepsOld, issuer);
  for (const mode of ['rsa','both']) {
    const {result, events} = await finish(app.url, issuer, mode);
    assert.equal(result.verdict, 'NOT_PROVEN', mode);
    assert.equal(result.usedAfter, null);
    assert.deepEqual(result.checks.slice(1).map(c=>c.reason), Array(5).fill('NOT_USED'));
    assert.ok(events.some(e=>e.type==='waiting' && e.for==='new-list' && e.fetched));
  }
});

test('restarting that app during the wait shows that it breaks', async t=>{
  const issuer = await issuerFor(t);
  const {jwksUrl, issuer:name, audience} = issuer.settings;
  let app = await keepsOld.start({port:0, jwksUrl, issuer:name, audience}), last, waits = 0;
  const port = Number(new URL(app.url).port);
  for await (const event of checkApp({target:parseTarget(app.url), issuer, mode:'rsa', wait:{every:20,limit:5000}})) {
    last = event;
    if (event.type!=='waiting') continue;
    // Stays closed for a few rounds, as a real restart does.
    if (++waits===1) await app.close();
    if (waits===5) app = await keepsOld.start({port, jwksUrl, issuer:name, audience});
  }
  await app.close();
  assert.equal(last.result.verdict, 'NOT_READY');
  assert.deepEqual(last.result.checks.map(c=>c.status), [200,401,401,401,401,401]);
});

test('another app that fetches the list cannot stand in for the one being checked', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, cached, issuer);
  const poll = setInterval(()=>fetch(issuer.settings.jwksUrl).then(r=>r.text(),()=>{}),5);
  t.after(()=>clearInterval(poll));
  assert.equal((await finish(app.url, issuer, 'rsa')).result.verdict, 'NOT_PROVEN');
});

test('a second run uses a new quantum-safe key name and starts again from one key', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, both, issuer);
  const first = await finish(app.url, issuer), second = await finish(app.url, issuer);
  const lists = r => r.events.filter(e=>e.type==='keys').map(e=>e.list);
  assert.deepEqual(lists(first).map(l=>l.length), [1,3]);
  assert.deepEqual(lists(second).map(l=>l.length), [1,3]);
  for (const i of [0,2]) assert.notEqual(lists(first)[1][i], lists(second)[1][i]);
  assert.equal(second.result.verdict, 'READY');
});

test('an app that remembers keys can be checked twice, and the second new key is still waited for', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, cached, issuer);
  await finish(app.url, issuer);
  const {result, events} = await finish(app.url, issuer);
  assert.equal(result.checks[0].result, 'pass');
  assert.equal(result.verdict, 'NOT_PROVEN');
  assert.ok(!events.some(e=>e.for==='first-list'));
});

test('localhost reaches a test copy on either local address', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, both, issuer);
  assert.equal((await finish(app.url.replace('127.0.0.1','localhost'), issuer)).result.verdict, 'READY');
  const six = createServer((q,r)=>r.writeHead(200).end());
  six.listen(0,'::1');
  try { await once(six,'listening'); } catch { return t.diagnostic('No IPv6 on this machine'); }
  t.after(()=>six.close());
  assert.equal((await finish('http://localhost:'+six.address().port+'/', issuer)).result.setup.code, 'OPEN');
});

test('setup stops with a plain reason before any check can pass', async t=>{
  const issuer = await issuerFor(t);
  const code = async (handler) => { const {result} = await finish(await plain(t,handler), issuer); assert.equal(result.verdict,'SETUP'); assert.equal(result.checks.length,0); return result.setup.code; };
  assert.equal(await code((q,r)=>r.writeHead(200).end()), 'OPEN');
  assert.equal(await code((q,r)=>r.writeHead(404).end()), 'NOT_FOUND');
  assert.equal(await code((q,r)=>r.writeHead(503).end()), 'ANSWER');
  assert.equal(await code((q,r)=>r.writeHead(401).end()), 'KEYS_NOT_READ');
  // Lets any login in without reading the keys.
  assert.equal(await code((q,r)=>r.writeHead(q.headers.authorization?200:401).end()), 'KEYS_NOT_READ');
  // Reads the list but refuses the login, for example because it expects another audience.
  assert.equal(await code(async (q,r)=>{ if (q.headers.authorization) await fetch(issuer.settings.jwksUrl); r.writeHead(401).end(); }), 'LOGIN_REFUSED');
  const server = createServer().listen(0,'127.0.0.1'); await once(server,'listening');
  const url = 'http://127.0.0.1:'+server.address().port+'/'; server.close(); await once(server,'close');
  assert.equal((await finish(url, issuer)).result.setup.code, 'OFFLINE');
});

test('a redirect is an answer and is never followed', async t=>{
  const issuer = await issuerFor(t);
  let followed = 0;
  const elsewhere = await plain(t,(q,r)=>{followed++; r.writeHead(200).end();});
  const url = await plain(t,(q,r)=>r.writeHead(302,{location:elsewhere}).end());
  const {result} = await finish(url, issuer);
  assert.equal(result.verdict, 'SETUP');
  assert.equal(followed, 0);
});

test('a server error or a dropped connection cannot count as a refusal', async t=>{
  const issuer = await issuerFor(t);
  const good = await appFor(t, both, issuer);
  for (const [name, spoil, status] of [
    ['500', r=>r.writeHead(500).end(), 500],
    ['dropped', r=>r.destroy(), null]
  ]) {
    // Behaves until it sees the expired login, then misbehaves for the rest.
    const url = await plain(t, async (q,r)=>{
      const answer = await fetch(good.url,{headers:q.headers.authorization?{authorization:q.headers.authorization}:{}});
      if (answer.status===401 && q.headers.authorization) return spoil(r);
      r.writeHead(answer.status).end();
    });
    const {result} = await finish(url, issuer);
    assert.equal(result.checks[4].status, status, name);
    assert.equal(result.checks[4].result, 'fail', name);
    assert.notEqual(result.verdict, 'READY', name);
  }
});

test('a stopped run ends without a verdict and frees the next run', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, cached, issuer);
  const stop = new AbortController();
  const events = [];
  for await (const event of checkApp({target:parseTarget(app.url), issuer, mode:'both', wait:{every:20,limit:60000}, signal:stop.signal})) {
    events.push(event);
    if (event.type==='waiting') stop.abort();
  }
  assert.equal(events.at(-1).type, 'stopped');
  assert.ok(!events.some(e=>e.type==='done'));
});

test('no event or result contains a login, a private key or an answer body', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t, both, issuer);
  const seen = [];
  const spy = await plain(t, async (q,r)=>{
    if (q.headers.authorization) seen.push(q.headers.authorization.slice(7));
    const answer = await fetch(app.url,{headers:q.headers.authorization?{authorization:q.headers.authorization}:{}});
    r.writeHead(answer.status).end('SECRET-BODY');
  });
  const {events} = await finish(spy, issuer);
  const text = JSON.stringify(events);
  assert.ok(seen.length>=6);
  for (const token of seen) for (const part of token.split('.')) assert.ok(!text.includes(part.slice(0,24)));
  assert.doesNotMatch(text, /SECRET-BODY|eyJ|PRIVATE|"d":|"priv":/);
});

test('only an app on this computer can be a target', ()=>{
  for (const url of ['http://localhost:3000/api/me','http://127.0.0.1/','https://[::1]:8443/x','http://LOCALHOST:80/a?b=c'])
    assert.ok(parseTarget(url));
  for (const url of ['http://example.com/','http://127.0.0.1.example.com/','http://localhost.example.com/','http://192.168.0.4/','http://10.0.0.1/','http://169.254.169.254/latest',
    'http://0.0.0.0:3000/','http://[::]/','http://127.0.0.2/','ftp://localhost/','file:///etc/passwd','javascript:alert(1)','http://user:pass@localhost/','localhost:3000','', 'http://localhost:3000/'+'a'.repeat(3000)])
    assert.throws(()=>parseTarget(url), /address/i, url);
});
