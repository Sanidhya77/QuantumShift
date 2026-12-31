// Rebuilds src/key/known.mjs: the RFC 7638 thumbprints of well-known public test
// keys whose private keys are published. Run: node examples/keys/build-known.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const thumbprint = jwk => {
  const order = { RSA: ['e', 'kty', 'n'], EC: ['crv', 'kty', 'x', 'y'], OKP: ['crv', 'kty', 'x'] }[jwk.kty];
  const canonical = '{' + order.map(k => JSON.stringify(k) + ':' + JSON.stringify(jwk[k])).join(',') + '}';
  return createHash('sha256').update(canonical).digest('base64url');
};

// The public keys are quoted from their public sources. Only public numbers appear here.
const keys = [
  { note: 'default RS256 key from the jwt.io debugger.', jwk: { kty: 'RSA', e: 'AQAB', n: 'u1SU1LfVLPHCozMxH2Mo4lgOEePzNm0tRgeLezV6ffAt0gunVTLw7onLRnrq0_IzW7yWR7QkrmBL7jTKEn5u-qKhbwKfBstIs-bMY2Zkp18gnTxKLxoS2tFczGkPLPgizskuemMghRniWaoLcyehkd3qqGElvW_VDL5AaWTg0nLVkjRo9z-40RQzuVaE8AkAFmxZzow3x-VJYKdjykkJ0iT9wCS0DRTXu269V264Vf_3jvredZiKRkgwlL9xNAwxXFg0x_XFw005UWVRIkdgcKWTjpBP2dPwVZ4WWC-9aGVd-Gyn1o0CLelf4rEjGoXbAAEgAqeGUxrcIlbjXfbcmw' } },
  { note: 'example RSA key from RFC 7515 (the JWS standard).', jwk: { kty: 'RSA', e: 'AQAB', n: 'ofgWCuLjybRlzo0tZWJjNiuSfb4p4fAkd_wWJcyQoTbji9k0l8W26mPddxHmfHQp-Vaw-4qPCJrcS2mJPMEzP1Pt0Bm4d4QlL-yRT-SFd2lZS-pCgNMsD1W_YpRPEwOWvG6b32690r2jZ47soMZo9wGzjb_7OMg0LOL-bSf63kpaSHSXndS5z5rexMdbBYUsLA9e-KXBdQOS-UTo7WTBEMa2R2CapHg665xsmtdVMTBQY4uDZlxvb3qCo5ZwKh9kG4LT6_I5IhlJH7aGhyxXFvUK-DWNmoudF8NAco9_h9iaGNj8q2ethFkMLs91kzk2PAcDTW9gb54h4FRWyuXpoQ' } }
];

const map = {};
for (const { note, jwk } of keys) map[thumbprint(jwk)] = note;
const out = '// Thumbprints (RFC 7638) of well-known public test keys whose private keys are published.\n'
  + '// Built by examples/keys/build-known.mjs. If a key here matches, logins it accepts can be forged by anyone.\n'
  + 'export const knownKeys = ' + JSON.stringify(map, null, 2) + ';\n';
writeFileSync(new URL('../../src/key/known.mjs', import.meta.url), out);
console.log('Wrote ' + Object.keys(map).length + ' thumbprints to src/key/known.mjs');
