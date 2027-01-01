// Keys that no library knows, and the larger ML-DSA keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createLocalJWKSet, jwtVerify } from 'jose';
import { createIssuer } from '../src/check/issuer.mjs';
import { checkApp } from '../src/check/run.mjs';
import { explain, explainUnknown } from '../src/check/advice.mjs';
import { reportPage } from '../src/check/report.mjs';
import { parseTarget } from '../src/check/target.mjs';
import { inLogin, newSigners } from '../src/check/decide.mjs';
import { tryUnknown, unknownKinds } from '../src/check/unknown.mjs';
import * as both from '../examples/apps/both.mjs';
import * as strict from '../examples/apps/strict.mjs';
import * as rsaOnly from '../examples/apps/rsa-only.mjs';
import * as keepsOld from '../examples/apps/keeps-old.mjs';
import * as onlyKnown from '../examples/apps/only-known.mjs';
import * as fooled from '../examples/apps/easy-to-fool.mjs';

const wait = {every:20,limit:400}, ids = unknownKinds.map(({id})=>id);
async function check(t, sample, {options={}, issuerOptions={}, front, restartable=false, ...more}={}) {
  const issuer = await createIssuer({port:0,loopbackOnly:true,...issuerOptions});
  t.after(()=>issuer.close());
  const {jwksUrl,issuer:name,audience} = issuer.settings;
  const launch = port => sample.start({port,jwksUrl,issuer:name,audience,...options});
  let app = await launch(0), {url} = app;
  t.after(()=>app.close());
  const restart = restartable ? async ()=>{ await app.close(); app = await launch(Number(new URL(url).port)); return true; } : undefined;
  if (front) {
    const server = createServer((req,res)=>front(req,res,issuer,async()=>(await fetch(app.url,{headers:{authorization:req.headers.authorization ?? ''}})).status)).listen(0,'127.0.0.1');
    await once(server,'listening');
    t.after(()=>{ server.close(); server.closeAllConnections(); });
    url = 'http://127.0.0.1:'+server.address().port+'/api/me';
  }
  const events = [];
  for await (const event of checkApp({target:parseTarget(url),issuer,wait,restart,unknownKeys:true,...more})) events.push(event);
  return {events,result:events.at(-1).result};
}
const outcomes = ({unknown}) => unknown.checks.map(({result})=>result);

test('apps that skip unknown keys pass, with one extra key list', async t=>{
  for (const [sample,mode] of [[both,'both'],[rsaOnly,'rsa']]) {
    const {result,events} = await check(t,sample,{mode});
    assert.equal(result.verdict,'READY');
    assert.equal(result.unknown.verdict,'SKIPS');
    assert.deepEqual(outcomes(result),['pass','pass','pass']);
    assert.equal(events.filter(({type})=>type==='keys').length,3);
    assert.match(explain(result).summary,/skipped three made-up kinds/);
  }
});

test('an app that passes the six checks can still break on a key it does not know', async t=>{
  const plain = await check(t,onlyKnown,{unknownKeys:false});
  assert.equal(plain.result.verdict,'READY');
  assert.equal('unknown' in plain.result,false);
  const {result,events} = await check(t,onlyKnown);
  assert.deepEqual(result.checks.map(({result})=>result),Array(6).fill('pass'));
  assert.equal(result.verdict,'NOT_READY');
  assert.deepEqual(outcomes(result),['fail','fail','fail']);
  assert.deepEqual(events.filter(({type})=>type==='unknown').map(({unknown})=>unknown.id),ids);
  const text = explain(result);
  assert.match(text.headline,/meets a key it does not know/);
  assert.match(text.summary,/a new key type, a new quantum-safe algorithm and a new elliptic curve in the key list/);
});

test('each kind of unknown key is blamed only for its own failure', async t=>{
  for (const id of ids) {
    const {result} = await check(t,onlyKnown,{options:{faults:[id]}});
    assert.deepEqual(result.unknown.checks.filter(({result})=>result==='fail').map(({id})=>id),[id]);
    assert.equal(result.verdict,'NOT_READY');
  }
});

test('an app that quietly keeps the old list is found only after a restart', async t=>{
  // It cannot read any list with another key type, so the six checks find it first.
  const stays = await check(t,keepsOld);
  assert.equal(stays.result.unknown.reason,'NO_GOOD_LOGIN');
  // This one reads ML-DSA and keeps the last list that worked when a made-up key arrives.
  const keeper = {start:options=>{
    let good = null;
    const read = async()=>{ const list = await (await fetch(options.jwksUrl)).json(); if (list.keys.some(({kid})=>kid.startsWith('unknown-'))) { if (!good) throw Error('No list'); } else good = list; return createLocalJWKSet(good); };
    const app = createServer(async(req,res)=>{ try { await jwtVerify(req.headers.authorization.slice(7),await read(),{issuer:options.issuer,audience:options.audience}); res.writeHead(200).end(); } catch { res.writeHead(401).end(); } }).listen(options.port,'127.0.0.1');
    return once(app,'listening').then(()=>({url:'http://127.0.0.1:'+app.address().port+'/api/me',close:async()=>{ const closed = once(app,'close'); app.close(); app.closeAllConnections(); await closed; }}));
  }};
  const left = await check(t,keeper);
  assert.equal(left.result.verdict,'NOT_PROVEN');
  assert.ok(left.result.unknown.checks.every(({reason})=>reason==='NOT_USED'));
  assert.match(explain(left.result).summary,/Restart your test copy/);
  const restarted = await check(t,keeper,{restartable:true});
  assert.equal(restarted.result.unknown.verdict,'BREAKS');
  assert.deepEqual(outcomes(restarted.result),['fail','fail','fail']);
});

test('a failure counts only if good logins work again with a normal list', async t=>{
  let stuck = false;
  const {result} = await check(t,both,{front:async(req,res,issuer,forward)=>{
    stuck ||= issuer.names().some(name=>name.startsWith('unknown-'));
    // It reads the list, like an app that limits logins after a while would.
    if (stuck) await (await fetch(issuer.settings.jwksUrl)).text();
    res.writeHead(stuck ? 401 : await forward()).end();
  }});
  assert.equal(result.verdict,'NOT_PROVEN');
  assert.ok(result.unknown.checks.every(({result,reason})=>result==='unproven' && reason==='NO_RECOVERY'));
  assert.match(explain(result).summary,/proves nothing/);
});

test('nothing is added when the app already broke on the quantum-safe key', async t=>{
  const {result,events} = await check(t,strict);
  assert.equal(result.unknown.reason,'NO_GOOD_LOGIN');
  assert.ok(!events.some(({type,list})=>type==='keys' && list.some(name=>name.startsWith('unknown-'))));
  assert.match(explain(result).headline,/stops everyone logging in/);
  assert.match(reportPage({...result,name:'App'}),/They were not added/);
});

test('made-up keys that fail only together are still a failure', async ()=>{
  const tries = [];
  const run = tryUnknown(async function*(list) { tries.push(list.length); return list.length>1 ? {result:'fail',reason:'REFUSED',status:401} : {result:'pass',reason:null,status:200}; });
  const {value} = await run.next();
  assert.equal(value.verdict,'BREAKS');
  assert.deepEqual(tries,[3,0,1,1,1]);
  const six = ['before','after','quantum','larger','expired','fake'].map(id=>({id,result:'pass',status:200,meaning:'accepted'}));
  assert.match(explain({checks:six,mode:'both',verdict:'NOT_READY',unknown:value}).summary,/several made-up keys together/);
});

test('made-up keys are new each time and hold no secret, and forged logins run before them', async t=>{
  const issuer = await createIssuer({port:0,loopbackOnly:true});
  t.after(()=>issuer.close());
  const read = async()=>(await (await fetch(issuer.settings.jwksUrl)).json()).keys;
  await issuer.begin('app');
  await issuer.publishUnknown(ids);
  const one = await read();
  await issuer.publishUnknown(ids);
  const two = await read();
  assert.deepEqual(one.map(({kty})=>kty.startsWith('urn:') ? 'made up' : kty),['made up','AKP','EC','RSA','RSA']);
  for (const [i,field] of ['kty','alg','crv'].entries()) { assert.match(one[i][field],/^urn:quantumshift:test:/); assert.notEqual(one[i][field],two[i][field]); }
  for (const key of [...one,...two]) for (const secret of ['d','p','q','priv']) assert.equal(key[secret],undefined);
  const found = await (await fetch(issuer.settings.issuer+'/.well-known/openid-configuration')).json();
  assert.ok(found.id_token_signing_alg_values_supported.every(alg=>alg==='RS256'));
  const {result} = await check(t,fooled,{attack:true});
  assert.equal(result.attacks.verdict,'LETS_IN');
  assert.equal(result.unknown.verdict,'SKIPS');
  assert.match(explain(result).headline,/login attacks/);
});

test('the words name the login of this app, and the report holds no login', async t=>{
  const {result} = await check(t,{start:options=>both.start({...options,algorithms:['ES256','ML-DSA-44']})},{issuerOptions:{alg:'ES256'}});
  assert.equal(result.unknown.verdict,'SKIPS');
  const broken = {...result,unknown:{verdict:'BREAKS',checks:ids.map(id=>({id,result:'fail',reason:'REFUSED',status:401}))}};
  assert.match(explainUnknown(broken)[0].text,/normal ES256 login, with HTTP 401/);
  const page = reportPage({...result,name:'App'});
  assert.match(page,/Made-up keys[^]*A new elliptic curve/);
  assert.doesNotMatch(page+JSON.stringify(result),/eyJ/);
});

test('ML-DSA-65 and 87 can join the list, with their real sizes', async t=>{
  for (const [newAlg,bytes] of Object.entries(newSigners)) {
    const {result} = await check(t,both,{issuerOptions:{newAlg},options:{algorithms:['RS256',newAlg]},unknownKeys:false,attack:true});
    assert.equal(result.verdict,'READY',newAlg);
    assert.equal(result.newAlg,newAlg);
    const quantum = result.checks.find(({id})=>id==='quantum'), larger = result.checks.find(({id})=>id==='larger');
    assert.equal(quantum.alg,newAlg);
    assert.ok(quantum.size>inLogin(bytes) && Math.abs(quantum.size-larger.size)<=4);
    assert.ok(explain(result).checks[3].text.includes(bytes.toLocaleString('en')+' bytes'));
  }
  const old = await check(t,both,{issuerOptions:{newAlg:'ML-DSA-65'},unknownKeys:false});
  assert.match(JSON.stringify(explain(old.result)),/Allow ML-DSA-65 beside RS256/);
  assert.doesNotMatch(JSON.stringify(explain(old.result)),/ML-DSA-44|\{smaller\}/);
  for (const newAlg of ['ML-DSA-45','RS256','toString']) await assert.rejects(createIssuer({port:0,newAlg}),/not supported/);
});

test('a login with a larger key never fits in a cookie, and the advice says so', async t=>{
  const run = newAlg => check(t,both,{issuerOptions:{newAlg,loginLength:600},options:{cookie:'sid',algorithms:['RS256',newAlg]},carry:{cookie:'sid'},unknownKeys:false});
  assert.equal((await run('ML-DSA-44')).result.verdict,'READY');
  for (const newAlg of ['ML-DSA-65','ML-DSA-87']) {
    const {result} = await run(newAlg), text = explain(result);
    assert.equal(result.verdict,'NOT_READY');
    assert.match(text.headline,/too big for a cookie/);
    assert.match(text.cause,new RegExp(newAlg+' signature alone takes '+inLogin(newSigners[newAlg]).toLocaleString('en')));
    assert.equal(text.steps[1][0],'Or use ML-DSA-44');
  }
});
