import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createLocalJWKSet, decodeJwt, decodeProtectedHeader, jwtVerify } from 'jose';
import { createIssuer } from '../src/check/issuer.mjs';
import { checkApp } from '../src/check/run.mjs';
import { explain, explainAttacks } from '../src/check/advice.mjs';
import { reportPage } from '../src/check/report.mjs';
import { attacks, attackVerdict, judgeAttack } from '../src/check/attacks.mjs';
import { parseTarget } from '../src/check/target.mjs';
import * as both from '../examples/apps/both.mjs';
import * as rsaOnly from '../examples/apps/rsa-only.mjs';
import * as strict from '../examples/apps/strict.mjs';
import * as careless from '../examples/apps/careless.mjs';
import * as fooled from '../examples/apps/easy-to-fool.mjs';

const wait = {every:20, limit:400};
async function setup(t, sample, {options={}, mode='both', attack=true, wrap, ...issuerOptions}={}) {
  const issuer = await createIssuer({port:0, loopbackOnly:true, ...issuerOptions});
  t.after(()=>issuer.close());
  const app = await sample.start({port:0, jwksUrl:issuer.settings.jwksUrl, issuer:issuer.settings.issuer, audience:issuer.settings.audience, ...options});
  t.after(()=>app.close());
  let {url} = app;
  if (wrap) {
    const front = createServer((req,res)=>wrap(req,res,async()=>(await fetch(app.url,{headers:{authorization:req.headers.authorization ?? ''}})).status)).listen(0,'127.0.0.1');
    await once(front,'listening');
    t.after(()=>{ front.close(); front.closeAllConnections(); });
    url = 'http://127.0.0.1:'+front.address().port+'/api/me';
  }
  const events = [];
  for await (const event of checkApp({target:parseTarget(url), issuer, mode, wait, attack})) events.push(event);
  return {events, result:events.at(-1).result};
}
const failed = result => result.attacks.checks.filter(({result})=>result==='fail').map(({id})=>id);

test('safe apps refuse every forged login', async t=>{
  for (const [sample,mode] of [[both,'both'],[rsaOnly,'rsa']]) {
    const {result} = await setup(t,sample,{mode});
    assert.equal(result.verdict,'READY');
    assert.equal(result.attacks.verdict,'HELD');
    assert.deepEqual(result.attacks.checks.map(({id})=>id),attacks.map(({id})=>id));
    assert.ok(result.attacks.checks.every(({attempts})=>attempts.length && attempts.every(({status})=>status===401)));
  }
});

test('each fault is found by its own attack, and the six checks alone miss it', async t=>{
  for (const [fault,expected] of [['none',['unsigned']],['secret',['public-secret']],['own-key',['own-key']],['own-list',['own-list']],['claims',['other-app','other-issuer']],['time',['too-early']]]) {
    const {result} = await setup(t,fooled,{options:{faults:[fault]}});
    assert.deepEqual(result.checks.map(({result})=>result),Array(6).fill('pass'),fault);
    assert.deepEqual(failed(result),expected,fault);
    assert.equal(result.verdict,'NOT_READY');
  }
  const {result} = await setup(t,fooled,{options:{faults:['none']},attack:false});
  assert.equal(result.verdict,'READY');
  assert.equal('attacks' in result,false);
});

test('both the RSA and the quantum-safe public key are tried as a password', async t=>{
  const {result} = await setup(t,fooled,{options:{faults:['secret']}});
  const through = result.attacks.checks.find(({id})=>id==='public-secret').attempts.filter(({accepted})=>accepted).map(({how})=>how);
  assert.ok(through.some(how=>/RS256 key as PEM$/.test(how)));
  assert.ok(through.some(how=>/ML-DSA-44 key as bytes$/.test(how)));
});

test('an app that checks no signature is named for each attack it falls for', async t=>{
  const {result} = await setup(t,careless);
  assert.equal(result.verdict,'NOT_READY');
  assert.ok(failed(result).includes('changed'));
  assert.match(explain(result).headline,/accepts fake logins/);
});

test('an app that breaks on the new key gets no attack result', async t=>{
  const {result,events} = await setup(t,strict,{mode:'rsa'});
  assert.equal(result.attacks.verdict,'NOT_PROVEN');
  assert.equal(result.attacks.reason,'NO_GOOD_LOGIN');
  assert.ok(!events.some(({type})=>type==='attack'));
});

test('refusals prove nothing once the app refuses good logins too', async t=>{
  let forgedSeen = false;
  const {result} = await setup(t,both,{wrap:async (req,res,forward)=>{
    const token = req.headers.authorization?.slice(7);
    if (token && decodeProtectedHeader(token).alg==='none') forgedSeen = true;
    res.writeHead(forgedSeen ? 401 : await forward()).end();
  }});
  assert.equal(result.verdict,'NOT_PROVEN');
  assert.equal(result.attacks.reason,'STOPPED_ANSWERING');
  assert.ok(result.attacks.checks.every(({result})=>result==='unproven'));
  assert.match(explain(result).summary,/stopped accepting good logins/);
});

test('an error is no clear refusal, and opening a strange address is a failure', ()=>{
  assert.equal(judgeAttack([[{status:401}],[{status:500}]]).result,'unproven');
  assert.equal(judgeAttack([[{status:500}],[{status:401},{status:200}]]).result,'fail');
  assert.deepEqual(judgeAttack([[{status:401}]],{fetched:true}),{result:'fail',reason:'FETCHED'});
  assert.equal(attackVerdict([{result:'pass'}]),'NOT_PROVEN');
});

test('an app that opens the address in a login fails even when it refuses the login', async t=>{
  const {result} = await setup(t,both,{wrap:async (req,res,forward)=>{
    const token = req.headers.authorization?.slice(7), jku = token && decodeProtectedHeader(token).jku;
    if (jku) await (await fetch(jku)).text();
    res.writeHead(await forward()).end();
  }});
  assert.deepEqual(failed(result),['own-list']);
  assert.equal(result.attacks.checks.find(({id})=>id==='own-list').reason,'FETCHED');
});

test('each forged login breaks only the rule it is meant to break', async t=>{
  for (const alg of ['RS256','ES256','EdDSA']) {
    const issuer = await createIssuer({port:0, loopbackOnly:true, alg});
    t.after(()=>issuer.close());
    await issuer.begin('app'); issuer.publishNew();
    const keys = createLocalJWKSet(await (await fetch(issuer.settings.jwksUrl)).json());
    const rules = {issuer:issuer.settings.issuer, audience:issuer.settings.audience};
    for (const [id,without] of [['other-app',{issuer:rules.issuer}],['other-issuer',{audience:rules.audience}]]) {
      const made = await issuer.forged(id,{quantumToo:true});
      assert.equal(made.length,2);
      for (const {token} of made) { await assert.rejects(jwtVerify(token,keys,rules)); await jwtVerify(token,keys,without); }
    }
    for (const {id} of attacks) for (const {token} of await issuer.forged(id,{quantumToo:true,listAddress:'http://127.0.0.1:1/keys'})) {
      await assert.rejects(jwtVerify(token,keys,{...rules,algorithms:[alg,'ML-DSA-44']}),undefined,id);
      const claims = decodeJwt(token);
      assert.equal(claims.sub,'quantumshift-test-user');
      if (id!=='other-app') assert.equal(claims.aud,rules.audience);
      if (id!=='other-issuer') assert.equal(claims.iss,rules.issuer);
      assert.ok(claims.exp*1000>Date.now());
    }
  }
});

test('the report explains each attack and holds no login', async t=>{
  const {result} = await setup(t,fooled);
  const {headline,steps} = explain(result), page = reportPage({...result,name:'Sample'});
  assert.equal(headline,'This app falls for 7 of 8 login attacks');
  assert.equal(steps.length,8);
  assert.match(page,/Login with no signature[^]*RFC 8725, 3\.2/);
  for (const text of [page,JSON.stringify(result),JSON.stringify(explainAttacks(result.attacks))]) assert.doesNotMatch(text,/eyJ/);
});
