// Reads the key list but checks neither the signature nor the expiry time. Never copy this.
import { decodeJwt } from 'jose';
import { main, serve } from './serve.mjs';

export function start({jwksUrl,issuer,audience,...options}) {
  return serve(async token=>{ await fetch(jwksUrl); decodeJwt(token); },options);
}
if (import.meta.main) await main('Sample app that checks almost nothing',start);
