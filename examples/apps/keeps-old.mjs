// Cannot read a list with an unknown key type, and quietly keeps the last list that worked. It seems fine until it restarts.
import { importJWK, jwtVerify } from 'jose';
import { main, serve } from './serve.mjs';

export function start({jwksUrl,issuer,audience,...options}) {
  let known = new Map();
  async function load() {
    const {keys} = await (await fetch(jwksUrl)).json();
    const next = new Map();
    for (const key of keys) {
      if (key.kty!=='RSA') throw Error('Unsupported key type '+key.kty);
      next.set(key.kid,await importJWK(key,'RS256'));
    }
    known = next;
  }
  return serve(token=>jwtVerify(token,async({kid})=>{
    if (!known.has(kid)) try { await load(); } catch (error) { if (!known.size) throw error; }
    return known.get(kid);
  },{issuer,audience,algorithms:['RS256']}),options);
}
if (import.meta.main) await main('Sample app that keeps the last list that worked',start);
