import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'node:http';
import { once } from 'node:events';
import { createLocalJWKSet, jwtVerify, decodeJwt, decodeProtectedHeader } from 'jose';
import { createIssuer } from '../src/check/issuer.mjs';

async function open(t, options={}) {
  const issuer = await createIssuer({port:0, ...options});
  t.after(()=>issuer.close());
  return issuer;
}
const list = async issuer => (await fetch(issuer.settings.jwksUrl)).json();

test('the published list holds public keys only and gains a quantum-safe key and a spare RSA key', async t=>{
  const issuer = await open(t);
  await issuer.begin('app');
  const one = await list(issuer);
  assert.deepEqual(one.keys.map(k=>k.kty), ['RSA']);
  issuer.publishNew();
  const two = await list(issuer);
  assert.deepEqual(two.keys.map(k=>[k.kty,k.alg,k.use]), [['RSA','RS256','sig'],['RSA','RS256','sig'],['AKP','ML-DSA-44','sig']]);
  assert.equal(Buffer.from(two.keys[2].pub,'base64url').length, 1312);
  for (const key of two.keys) for (const secret of ['d','p','q','dp','dq','qi','priv']) assert.equal(key[secret], undefined);
  for (const path of ['/.well-known/jwks.json']) assert.deepEqual(await (await fetch(issuer.settings.issuer+path)).json(), two);
  const discovery = await (await fetch(issuer.settings.issuer+'/.well-known/openid-configuration')).json();
  assert.equal(discovery.issuer, issuer.settings.issuer);
  assert.equal(discovery.jwks_uri, issuer.settings.jwksUrl);
  assert.equal((await fetch(issuer.settings.issuer+'/anything')).status, 404);
});

test('each kind of login differs from a good one in exactly one way', async t=>{
  const issuer = await open(t);
  await issuer.begin('app'); issuer.publishNew();
  const keys = createLocalJWKSet(await list(issuer));
  const verify = token => jwtVerify(token, keys, {issuer:issuer.settings.issuer, audience:issuer.settings.audience});
  const good = await issuer.login('rsa');
  assert.equal((await verify(good.token)).payload.sub, 'quantumshift-test-user');
  assert.equal((await verify((await issuer.login('quantum')).token)).protectedHeader.alg, 'ML-DSA-44');
  assert.equal((await issuer.login('quantum')).signature, 2420);
  await verify((await issuer.login('padded')).token);
  await verify((await issuer.login('spare')).token);
  await assert.rejects(verify((await issuer.login('expired')).token), {code:'ERR_JWT_EXPIRED'});
  const fake = await issuer.login('fake');
  assert.deepEqual(decodeProtectedHeader(fake.token), decodeProtectedHeader(good.token));
  await assert.rejects(verify(fake.token), {code:'ERR_JWS_SIGNATURE_VERIFICATION_FAILED'});
  await assert.rejects(verify((await issuer.login('unlisted')).token), {code:'ERR_JWKS_NO_MATCHING_KEY'});
  const sizes = [(await issuer.login('padded')).token.length, (await issuer.login('quantum')).token.length];
  assert.ok(Math.abs(sizes[0]-sizes[1])<=4, sizes.join());
});

test('test logins are as long as real ones, and the length can be set', async t=>{
  const before = async (issuer,kind) => (await issuer.login(kind)).token.lastIndexOf('.');
  for (const [loginLength,alg] of [[undefined,'RS256'],[undefined,'ES256'],[2000,'RS256'],[2000,'EdDSA']]) {
    const issuer = await open(t,{...(loginLength && {loginLength}), alg, claims:{role:'admin'}});
    await issuer.begin('x'); issuer.publishNew();
    for (const kind of ['rsa','quantum','spare','expired','fake']) assert.ok(Math.abs(await before(issuer,kind)-(loginLength ?? 1145))<=3, kind+' '+await before(issuer,kind));
    assert.ok(Math.abs((await issuer.login('padded')).token.length-(await issuer.login('quantum')).token.length)<=4);
  }
  // Details that the person gives count towards the length, and longer ones are never cut.
  const long = await open(t,{loginLength:600, claims:{about:'y'.repeat(900)}}), plain = await open(t,{loginLength:0});
  assert.ok(await before(long,'rsa')>1200);
  for (const issuer of [long,plain]) assert.ok(!('pad' in decodeJwt((await issuer.login('rsa')).token)));
  for (const loginLength of [-1,1.5,8001,'9',NaN]) await assert.rejects(createIssuer({port:0,loginLength}),/login length/);
});
test('extra claims are added but cannot replace the standard ones', async t=>{
  const issuer = await open(t, {audience:'orders', claims:{role:'admin', email:'test@example.com'}});
  await issuer.begin('app');
  const {payload} = await jwtVerify((await issuer.login('rsa')).token, createLocalJWKSet(await list(issuer)), {audience:'orders'});
  assert.equal(payload.role, 'admin');
  for (const claims of [{iss:'x'},{aud:'x'},{sub:'x'},{iat:1},{exp:9999999999},{nbf:1},[1],'x',{big:'x'.repeat(2100)}])
    await assert.rejects(createIssuer({port:0, claims}), /claims/i);
});

test('a page view of the key list does not count as the app reading it', async t=>{
  const issuer = await open(t);
  await issuer.begin('app');
  const [page] = await once(get(issuer.settings.jwksUrl, {headers:{'sec-fetch-mode':'navigate'}}),'response');
  page.resume();
  assert.equal(issuer.wasRead(), false);
  await list(issuer);
  assert.equal(issuer.wasRead(), true);
  issuer.publishNew();
  assert.equal(issuer.wasRead(), false);
});

test('a used port is reported in plain words', async t=>{
  const issuer = await open(t);
  await assert.rejects(createIssuer({port:issuer.settings.port}), /port \d+ is already in use/i);
});
