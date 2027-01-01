// How real apps differ from the samples: other keys, cookies, several processes, containers, and apps that QuantumShift starts.
import test from 'node:test';
import assert from 'node:assert/strict';
import http, { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createIssuer } from '../src/check/issuer.mjs';
import { checkApp, roundsFor } from '../src/check/run.mjs';
import { carrier, parseTarget, send } from '../src/check/target.mjs';
import { explain, setupHelp } from '../src/check/advice.mjs';
import { reportPage } from '../src/check/report.mjs';
import { signers, together } from '../src/check/decide.mjs';
import { environment } from '../src/check/start.mjs';
import { clean } from '../src/check/output.mjs';
import * as both from '../examples/apps/both.mjs';
import * as cached from '../examples/apps/cached.mjs';
import * as strict from '../examples/apps/strict.mjs';
import * as rsaOnly from '../examples/apps/rsa-only.mjs';

const root = fileURLToPath(new URL('..',import.meta.url)), quick = {every:20,limit:400};
async function issuerFor(t, options={}) { const issuer = await createIssuer({port:0,...options}); t.after(()=>issuer.close()); return issuer; }
async function appFor(t, sample, issuer, more={}) {
  const {jwksUrl,issuer:name,audience} = issuer.settings;
  const app = await sample.start({port:0,jwksUrl,issuer:name,audience,...more});
  t.after(()=>app.close());
  return app;
}
async function finish(url, issuer, more={}) {
  let last;
  for await (const event of checkApp({target:parseTarget(url), issuer, wait:quick, ...more})) last = event;
  return last.result;
}
const results = result => result.checks.map(check=>check.result);
// Sends each new connection to the next app, as a balancer in front of several processes does.
async function balancer(t, apps) {
  let next = 0;
  const server = createServer(async (req,res)=>{
    const {authorization} = req.headers;
    const answer = await fetch(apps[next++%apps.length].url,{headers:authorization ? {authorization} : {}});
    res.writeHead(answer.status).end();
  }).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{ server.close(); server.closeAllConnections(); });
  return 'http://127.0.0.1:'+server.address().port+'/api/me';
}

test('every kind of key that apps use today can be checked', async t=>{
  for (const alg of Object.keys(signers)) {
    const issuer = await issuerFor(t,{alg});
    const app = await appFor(t,both,issuer,{algorithms:[alg,'ML-DSA-44']});
    const result = await finish(app.url,issuer);
    assert.equal(result.verdict,'READY',alg);
    assert.equal(result.alg,alg);
    const words = JSON.stringify(explain(result))+reportPage({...result,name:'App'});
    if (/^[RP]S/.test(alg)) assert.match(words,/RSA/); else assert.doesNotMatch(words,/RSA/,alg);
  }
  for (const alg of ['HS256','none','ML-DSA-44','toString']) await assert.rejects(createIssuer({port:0,alg}),/not supported/);
});

test('an app that only allows another kind of key never gets past the setup', async t=>{
  const issuer = await issuerFor(t,{alg:'ES256'});
  const result = await finish((await appFor(t,rsaOnly,issuer)).url,issuer);
  assert.match(result.setup.code,/^(KEYS_NOT_READ|LOGIN_REFUSED)$/);
});

test('a login in a cookie or another header is found there and nowhere else', async t=>{
  const issuer = await issuerFor(t,{loginLength:600});
  const app = await appFor(t,both,issuer,{cookie:'session'});
  const good = await finish(app.url,issuer,{carry:carrier({cookie:'session'})});
  assert.equal(good.verdict,'READY');
  assert.match(explain(good).checks[3].text,/the cookie takes 3,\d\d\d of the 4,096 bytes that browsers keep\. You set the length of a login to 600/);
  assert.equal((await finish(app.url,issuer)).verdict,'SETUP');
  const inner = await appFor(t,both,issuer);
  const server = createServer(async (req,res)=>{
    const token = req.headers['x-access-token'];
    res.writeHead((await fetch(inner.url,{headers:token ? {authorization:'Bearer '+token} : {}})).status).end();
  }).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{ server.close(); server.closeAllConnections(); });
  assert.equal((await finish('http://127.0.0.1:'+server.address().port+'/',issuer,{carry:carrier({header:'X-Access-Token'})})).verdict,'READY');
});

test('a cookie that browsers would drop fails, even when the app accepts it', async t=>{
  const issuer = await issuerFor(t);
  const app = await appFor(t,both,issuer,{cookie:'session'});
  const result = await finish(app.url,issuer,{carry:{cookie:'session'}});
  assert.deepEqual(result.checks.map(check=>check.status),[200,200,200,200,401,401]);
  assert.deepEqual(results(result),['pass','pass','fail','fail','pass','pass']);
  assert.match(explain(result).headline,/too big for a cookie/);
  const text = explain(result), most = Number(/Up to about ([\d,]+) fit/.exec(text.steps[0][1])[1].replace(',',''));
  assert.match(text.summary,/as long as one from a real login server, 1,145/);
  // The length that the advice gives is right: that fits, and a little more does not.
  for (const [loginLength,verdict] of [[most-4,'READY'],[most+4,'NOT_READY']]) {
    const other = await issuerFor(t,{loginLength});
    assert.equal((await finish((await appFor(t,both,other,{cookie:'session'})).url,other,{carry:{cookie:'session'}})).verdict,verdict,String(loginLength));
  }
  const given = await issuerFor(t,{loginLength:1000}), own = explain(await finish((await appFor(t,both,given,{cookie:'session'})).url,given,{carry:{cookie:'session'}}));
  assert.match(own.summary,/You set the length/);
  assert.match(own.steps[0][0],/Make the login smaller/);
  // The same login fits in a header.
  assert.equal((await finish((await appFor(t,both,issuer)).url,issuer)).verdict,'READY');
});

test('names for a cookie or header cannot add another header', ()=>{
  assert.deepEqual(carrier({}),{});
  assert.deepEqual(carrier({header:'Authorization'}),{});
  for (const bad of [{cookie:'a b'},{cookie:'a=b'},{cookie:'a;b'},{header:'X\r\nY'},{header:'Host'},{header:'content-length'},{cookie:'a',header:'b'},{cookie:'x'.repeat(101)}]) assert.throws(()=>carrier(bad));
});

test('one process that breaks is found among several', async t=>{
  const issuer = await issuerFor(t);
  const good = await Promise.all([1,2,3].map(()=>appFor(t,both,issuer))), broken = await appFor(t,strict,issuer);
  assert.equal((await finish(await balancer(t,good),issuer,{processes:3})).verdict,'READY');
  // Nobody said that there are several processes, so the run has to notice.
  for (const processes of [4,1]) {
    const result = await finish(await balancer(t,[...good,broken]),issuer,{processes,mode:'rsa'});
    assert.notEqual(result.verdict,'READY',String(processes));
    assert.equal(result.checks[1].reason,'SOME_OLD');
    assert.match(explain(result).headline,/Some copies/);
  }
});

test('processes that disagree before the change stop the setup', async t=>{
  const issuer = await issuerFor(t);
  const url = await balancer(t,[await appFor(t,both,issuer),await appFor(t,both,issuer,{audience:'other'})]);
  const {setup} = await finish(url,issuer,{processes:2});
  assert.equal(setup.code,'MIXED');
  assert.match(setupHelp(setup).title,/different answers/);
});

test('answers that differ never count as one clear answer', ()=>{
  assert.deepEqual(together([{status:200},{status:204}]).mixed,undefined);
  assert.deepEqual(together([{status:200},{status:401},{status:200}]),{status:401,mixed:{accepted:2,refused:1}});
  assert.equal(roundsFor(1),1);
  // The chance to miss one of n processes that are picked at random stays near 1 in 1,000.
  for (const n of [2,4,8,32]) assert.ok(n*(1-1/n)**roundsFor(n)<0.0012,String(n));
});

test('settings for the app are filled in by name', ()=>{
  const settings = {jwksUrl:'http://k/keys',issuer:'http://k',audience:'a'};
  assert.deepEqual(environment(['OIDC={issuer}/x','PLAIN=1=2'],settings),{JWKS_URL:'http://k/keys',JWKS_URI:'http://k/keys',ISSUER:'http://k',AUDIENCE:'a',OIDC:'http://k/x',PLAIN:'1=2'});
  assert.throws(()=>environment(['nope'],settings),/NAME=value/);
});

test('a login inside a container names this computer as Docker does', async t=>{
  const issuer = await issuerFor(t);
  await issuer.configure({claims:{},audience:'my-app',type:'JWT',container:true});
  assert.equal(issuer.settings.jwksUrl,'http://host.docker.internal:'+issuer.settings.port+'/keys');
  await issuer.configure({claims:{},audience:'my-app',type:'JWT',subject:'user-7'});
  assert.equal(issuer.settings.issuer,'http://127.0.0.1:'+issuer.settings.port);
  await issuer.begin('app');
  assert.equal(JSON.parse(Buffer.from((await issuer.login('rsa')).token.split('.')[1],'base64url')).sub,'user-7');
});

async function freePort() { const server = createServer().listen(0,'127.0.0.1'); await once(server,'listening'); const {port} = server.address(); server.close(); await once(server,'close'); return port; }
async function cli(app, ...more) {
  const port = await freePort(), url = 'http://127.0.0.1:'+port+'/api/me';
  const child = spawn(process.execPath,['cli.mjs','check-app','--url',url,'--issuer-port',String(await freePort()),'--env','PORT='+port,'--start','"'+process.execPath+'" '+app,...more],{cwd:root});
  let out = '';
  child.stdout.on('data',data=>out+=data); child.stderr.on('data',data=>out+=data);
  const [code] = await once(child,'close');
  const left = await fetch(url).then(()=>true,()=>false);
  return {code,out,left};
}
test('the sender rechecks a changed target before constructing a request',async t=>{
  const request = t.mock.method(http,'request',()=>{ throw Error('unexpected transport'); });
  const target = parseTarget('http://127.0.0.1/');
  target.hostname = '192.0.2.1';
  await assert.rejects(async ()=>send(target,'synthetic-marker'),/on this computer/);
  assert.equal(request.mock.callCount(),0);
});

test('managed command and child output stay out of the CLI transcript',async ()=>{
  const {code,out} = await cli('-e "console.log(process.env.MARKER);console.error(process.env.MARKER);process.exit(3)"','--env','MARKER=child-canary');
  assert.equal(code,1);
  assert.ok(!out.includes('child-canary') && !out.includes('process.env.MARKER'));
});

test('an app that does not start shows its last lines, without logins, keys or given settings', async ()=>{
  const secret = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl';
  const {code,out} = await cli('-e "for (let i=0;i<40;i++) console.log(\'line \'+i); console.log(\'Bearer \'+process.env.LOGIN); throw Error(\'Missing DATABASE_URL\')"','--env','LOGIN='+secret);
  assert.equal(code,1);
  assert.match(out,/stopped with code 1[^]*line 39[^]*Missing DATABASE_URL/);
  assert.ok(!out.includes('line 5\n') && !out.includes(secret));
});

test('text that looks like a login, a key or a password is hidden, and an error stays readable', ()=>{
  const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl', random = 'q7Zk2v9XwB4tLm8RcY1nHs5D';
  for (const [line,gone] of [['login '+jwt+' refused',jwt],['Authorization: Basic YWxhZGRpbg==','YWxh'],['Cookie: sid=abc; other=def','def'],['DB_PASSWORD=short','short'],
    ['{"client_secret":"a b"}','a b'],['postgres://admin:hunter2@db/app','hunter2'],['id '+random,random],['-----BEGIN PRIVATE KEY-----\nabc\ndef\n-----END PRIVATE KEY-----','abc'],['abc\ndef\n-----END PRIVATE KEY-----','abc'],['a value','value']]) {
    const safe = clean(line,['value']);
    assert.ok(!safe.includes(gone) && safe.includes('[hidden]'),line+' -> '+safe);
  }
  for (const line of ["Error: Cannot find module '/home/me/shop/node_modules/express/index.js'",'    at Module._compile (node:internal/modules/cjs/loader:1554:14)',"code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'",
    'org.springframework.security.oauth2.jwt.JwtDecoderInitializationException: Failed','Error: listen EADDRINUSE: address already in use 127.0.0.1:3000','KeyError: \'DATABASE_URL\'']) assert.equal(clean(line),line);
  assert.equal(clean('\u001b[31mred\u001b[0m\u0007'),'red');
  assert.equal(clean('blue-sky',['blue','blue-sky']),'[hidden]');
});

test('QuantumShift starts the app, restarts it for the new key and stops it at the end', async ()=>{
  const [good,quiet,dead] = await Promise.all([cli('examples/apps/cached.mjs'),cli('examples/apps/keeps-old.mjs','--accept','rsa'),cli('-e "process.exit(3)"')]);
  assert.equal(good.code,0,good.out);
  // This one looks fine until it restarts, and nobody had to restart it by hand.
  assert.equal(quiet.code,2,quiet.out);
  assert.match(quiet.out,/stops everyone logging in/);
  assert.equal(dead.code,1);
  assert.match(dead.out,/did not answer[^]*stopped with code 3[^]*printed nothing/);
  for (const {left} of [good,quiet,dead]) assert.equal(left,false);
});

test('an app that cannot start with the new list fails, and is not waited for', async t=>{
  const issuer = await issuerFor(t);
  const app = await cached.start({port:0,...{jwksUrl:issuer.settings.jwksUrl,issuer:issuer.settings.issuer,audience:'my-app'}});
  const restart = async () => { await app.close(); await fetch(issuer.settings.jwksUrl); return false; };
  const result = await finish(app.url,issuer,{restart});
  assert.equal(result.verdict,'NOT_READY');
  assert.equal(result.restarted,true);
  assert.equal(result.usedAfter,null);
  assert.match(explain(result).headline,/makes the app fail/);
});
