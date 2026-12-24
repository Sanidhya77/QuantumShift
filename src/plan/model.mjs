// One change of keys, seen by twelve apps. The fast clock exists only in this worker, and the keys never leave it.
import { parentPort, workerData } from 'node:worker_threads';
import { SignJWT, createRemoteJWKSet, customFetch, exportJWK, generateKeyPair, jwtVerify } from 'jose';

const {reads, times, life, cache, sign, remove} = workerData;
const issuer = 'http://127.0.0.1', audience = 'my-app', epoch = 1800000000;
let now = 0;
Date.now = () => (epoch+now)*1000;

async function makeKey(alg, kid) {
  const {publicKey,privateKey} = await generateKeyPair(alg);
  const jwk = {...await exportJWK(publicKey), alg, kid, use:'sig'};
  return {jwk, login:at=>new SignJWT({}).setProtectedHeader({alg,kid}).setIssuer(issuer).setAudience(audience).setSubject('test-user')
    .setIssuedAt(epoch+at).setExpirationTime(epoch+at+life).sign(privateKey)};
}
const [rsa,quantum] = await Promise.all([makeKey('RS256','rsa'),makeKey('ML-DSA-44','pq')]);
const listAt = at => at<0 ? [rsa] : at<remove ? [rsa,quantum] : [quantum];
const signerAt = at => at<sign ? rsa : quantum;

// Four logins for each moment: a new one, the oldest that is still valid, one that has just expired, and a fake signed with the RSA key.
const logins = new Map();
for (const at of times) logins.set(at, await Promise.all([signerAt(at).login(at), signerAt(at-life+1).login(at-life+1), signerAt(at-life).login(at-life), rsa.login(at)]));

const refusals = new Set(['ERR_JWKS_NO_MATCHING_KEY','ERR_JWT_EXPIRED']);
async function accepted(app, token) {
  try {
    await jwtVerify(token, app, {issuer, audience, algorithms:['RS256','ML-DSA-44'], requiredClaims:['sub','iat','exp'], currentDate:new Date(Date.now())});
    return true;
  } catch (error) {
    if (refusals.has(error.code)) return false;
    throw error;
  }
}

for (const read of reads) {
  // It keeps a list for `cache` seconds. Meeting an unknown key does not make it look again.
  const app = createRemoteJWKSet(new URL(issuer+'/keys'),{cacheMaxAge:cache*1000, cooldownDuration:cache*1000,
    [customFetch]:async()=>Response.json({keys:listAt(now).map(({jwk})=>jwk)})});
  let last = null;
  const answers = [];
  for (const at of times) {
    const due = read+Math.floor((at-read)/cache)*cache;
    if (due!==last) { now = last = due; await app.reload(); }
    now = at;
    const result = {at};
    for (const [i,name] of ['fresh','oldest','expired','fake'].entries()) result[name] = await accepted(app,logins.get(at)[i]);
    answers.push(result);
  }
  parentPort.postMessage({read, answers});
}
