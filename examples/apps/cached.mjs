// Accepts both keys with the usual library settings: it remembers the list and waits 30 seconds before fetching it again.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { main, serve } from './serve.mjs';

export function start({jwksUrl,issuer,audience,algorithms=['RS256','ML-DSA-44'],...options}) {
  const keys = createRemoteJWKSet(new URL(jwksUrl));
  return serve(token=>jwtVerify(token,keys,{issuer,audience,algorithms}),options);
}
if (import.meta.main) await main('Sample app that remembers the key list',start);
