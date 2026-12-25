// Accepts RSA and quantum-safe logins.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { main, serve } from './serve.mjs';

export function start({jwksUrl,issuer,audience,algorithms=['RS256','ML-DSA-44'],...options}) {
  const keys = createRemoteJWKSet(new URL(jwksUrl),{cacheMaxAge:0, cooldownDuration:0});
  return serve(token=>jwtVerify(token,keys,{issuer,audience,algorithms}),options);
}
if (import.meta.main) await main('Sample app that accepts both keys',start);
