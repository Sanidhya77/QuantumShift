// Synthetic campus API. Each verifier holds a snapshot until refresh() is called.
import { createLocalJWKSet, generateKeyPair, exportJWK, SignJWT, jwtVerify } from 'jose';
import { createServer, get } from 'node:http';
import { once } from 'node:events';

export async function makeIssuer(algorithms) {
  const keys = new Map();
  for (const alg of algorithms) {
    const {privateKey, publicKey} = await generateKeyPair(alg);
    const jwk = { ...await exportJWK(publicKey), alg, kid: 'key-' + alg, use: 'sig' };
    keys.set(alg, {privateKey, jwk});
  }
  return {
    published(policy) {
      return {keys: policy.publishKeys.map(a => keys.get(a).jwk)};
    },
    issue(policy, time, audience = policy.audience) {
      const alg = policy.signWith;
      const key = keys.get(alg);
      return new SignJWT({role:'student'}).setProtectedHeader({alg, kid:key.jwk.kid, typ:'at+jwt'})
        .setIssuer(policy.issuer).setAudience(audience).setSubject('demo-student')
        .setIssuedAt(time).setExpirationTime(time + policy.lifetimeSeconds)
        .sign(key.privateKey);
    }
  };
}

export function verifier(policy, snapshot) {
  let resolve = createLocalJWKSet(snapshot);
  return {
    refresh(keys) { resolve = createLocalJWKSet(keys); },
    async verify(token, time) {
      try {
        await jwtVerify(token, resolve, {
          algorithms: policy.verifyWith, issuer: policy.issuer, audience: policy.audience,
          typ:'at+jwt', requiredClaims:['sub','iat','exp'], currentDate: new Date(time * 1000)
        });
        return 'accepted';
      } catch (error) {
        // Unexpected runtime errors must never count as successful denials.
        if (['ERR_JOSE_ALG_NOT_ALLOWED','ERR_JWKS_NO_MATCHING_KEY','ERR_JWT_EXPIRED',
             'ERR_JWT_CLAIM_VALIDATION_FAILED','ERR_JWS_SIGNATURE_VERIFICATION_FAILED'].includes(error.code))
          return error.code;
        throw error;
      }
    }
  };
}

// Send only a synthetic token to a disposable loopback HTTP/1.1 listener.
export async function transport(token, maxHeaderSize) {
  const server = createServer({maxHeaderSize}, (req, res) => {
    res.writeHead(req.headers.authorization === 'Bearer ' + token ? 204 : 400).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    return await new Promise((resolve,reject) => {
      const req = get({host:'127.0.0.1', port:server.address().port, agent:false,
        headers:{Host:'course.example', Authorization:'Bearer ' + token}}, res => {
          res.resume();
          resolve(res.statusCode);
        });
      req.on('error', reject);
      req.setTimeout(3000, () => req.destroy(new Error('Local HTTP test timed out')));
    });
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
