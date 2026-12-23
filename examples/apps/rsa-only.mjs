// Accepts RSA logins and skips keys it does not know.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { main, serve } from './serve.mjs';

export function start({jwksUrl,issuer,audience,...options}) {
  const keys = createRemoteJWKSet(new URL(jwksUrl),{cacheMaxAge:0, cooldownDuration:0});
  return serve(token=>jwtVerify(token,keys,{issuer,audience,algorithms:['RS256']}),options);
}
if (import.meta.main) await main('Sample app that accepts RSA only',start);
