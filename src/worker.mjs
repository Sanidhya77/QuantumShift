// The virtual clock is confined to this worker. Requests run sequentially.
import { parentPort, workerData } from 'node:worker_threads';
import { Agent, createServer, get } from 'node:http';
import { once } from 'node:events';
import {
  SignJWT, generateKeyPair, exportJWK, jwtVerify, createRemoteJWKSet, customFetch
} from 'jose';
import { alteredSignature, rejectionClaim } from './policy.mjs';

const { rules, change: { rollbackAt } } = workerData;
const issuer = 'https://campus.example', audience = 'course-api', identity = 'demo-student';
const epoch = 1800000000;
let now = 0;
Date.now = () => (epoch + now) * 1000;
const algorithms = ['RS256', rules.target];

async function signer(kid, alg) {
  const { publicKey, privateKey } = await generateKeyPair(alg);
  const jwk = { ...await exportJWK(publicKey), kid, alg, use: 'sig' };
  function issue(at, iss = issuer, aud = audience) {
    return new SignJWT({role:'student'}).setProtectedHeader({kid, alg, typ:'at+jwt'})
      .setSubject(identity).setIssuer(iss).setAudience(aud).setIssuedAt(epoch + at)
      .setExpirationTime(epoch + at + rules.lifetimeSeconds).sign(privateKey);
  }
  return { jwk, issue };
}

const [A,B,C] = await Promise.all([
  signer('A','RS256'), signer('B',rules.target), signer('C','RS256')
]);
const prior = await A.issue(-121), warm = await B.issue(-120);
const active = await B.issue(rollbackAt - 1), restored = await C.issue(rollbackAt);
const sessions = {
  prior, warm, active, restored,
  wrongIssuer: await C.issue(rollbackAt,'https://other.invalid'),
  wrongAudience: await C.issue(rollbackAt,issuer,'other-api'),
  changedSignature: alteredSignature(restored)
};

// Each history starts independently with AB cached at -1. C is published at 0.
// Only delivery of the initial response is delayed. JOSE decides when to refetch.
function consumer(firstRead, delivery) {
  const state = { firstRead, delivery, reads: 0, installedAt: null };
  state.resolve = createRemoteJWKSet(new URL('https://fixture.invalid/keys'), {
    cacheMaxAge: rules.resolverSeconds * 1000,
    cooldownDuration: rules.cooldownSeconds * 1000,
    [customFetch]: async () => {
      const cached = now < rules.intermediarySeconds - 1;
      const keys = cached ? [A.jwk,B.jwk] : [A.jwk,B.jwk,C.jwk];
      if (state.reads++ === 0) now += delivery;
      state.installedAt = now;
      return Response.json({ keys });
    }
  });
  return state;
}

const known = new Set(['ERR_JWKS_NO_MATCHING_KEY','ERR_JWT_EXPIRED',
  'ERR_JWT_CLAIM_VALIDATION_FAILED','ERR_JWS_SIGNATURE_VERIFICATION_FAILED']);
let pending;
const server = createServer({ maxHeaderSize: rules.headerBytes }, async (req,res) => {
  const ctx = pending;
  if (!ctx || req.url !== '/login' || req.headers.authorization !== 'Bearer ' + ctx.token) {
    res.writeHead(400).end();
    return;
  }
  try {
    const {payload} = await jwtVerify(req.headers.authorization.slice(7),ctx.client.resolve,{
      algorithms, issuer, audience, typ:'at+jwt', requiredClaims:['sub','iat','exp'],
      currentDate:new Date(Date.now())
    });
    ctx.identityMatch = payload.sub === identity && payload.role === 'student';
    ctx.outcome = ctx.identityMatch ? 'accepted' : 'identity mismatch';
    res.writeHead(ctx.identityMatch ? 204 : 401).end();
  } catch (err) {
    if (!known.has(err.code)) {
      res.writeHead(500).end();
      return;
    }
    ctx.outcome = err.code;
    ctx.claim = rejectionClaim(err);
    res.writeHead(401).end();
  }
});

const agent = new Agent({keepAlive:true, maxSockets:1});
const rows = [];
async function check(client, at, name, token = sessions[name], cohort = name) {
  now = at;
  const previous = client.reads;
  const ctx = pending = {client, token};
  const status = await new Promise((ok,fail) => {
    const request = get({host:'127.0.0.1',port:server.address().port,path:'/login',agent,
      headers:{authorization:'Bearer ' + token}},res => {
      res.resume();
      res.once('end',()=>ok(res.statusCode));
      res.once('error',fail);
    });
    request.setTimeout(5000,()=>request.destroy(new Error('Loopback timeout')));
    request.once('error',fail);
  });
  pending = null;
  if (status !== 431 && !ctx.outcome) throw new Error('Loopback verification did not complete');
  rows.push({name, cohort, at, firstRead:client.firstRead, delivery:client.delivery,
    installedAt:client.installedAt, ids:client.resolve.jwks()?.keys.map(k=>k.kid).join('') ?? '',
    lookups:client.reads-previous, status, layer:status === 431 ? 'transport' : 'verification',
    identityMatch:ctx.identityMatch ?? null, claim:ctx.claim ?? null,
    actual:status === 431 ? 'HTTP_431' : ctx.outcome});
}

async function replay() {
  const fresh = consumer(null,0);
  for (const name of ['restored','prior','active','wrongIssuer','wrongAudience','changedSignature'])
    await check(fresh,rollbackAt,name);

  for (const delivery of rules.deliverySeconds) {
    for (let at=0; at+delivery<=rules.lastWarmSecond; at++) {
      const client = consumer(at,delivery);
      await check(client,at,'warm');
      for (const name of ['restored','prior','active']) await check(client,rollbackAt,name);
    }
  }

  // Probe the last token of each issuance window independently at its expiry.
  for (const [name,issued] of [['prior',-121],['active',rollbackAt-1],['restored',rollbackAt]]) {
    const expires = issued + rules.lifetimeSeconds;
    await check(fresh,expires-1,'beforeExpiry',sessions[name],name);
    await check(fresh,expires,'expired',sessions[name],name);
  }
}

server.listen(0,'127.0.0.1');
try {
  await once(server,'listening');
  await replay();
  parentPort.postMessage(rows);
} finally {
  agent.destroy();
  server.close();
  server.closeAllConnections();
}
