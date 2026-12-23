// Rejects the whole key list when it finds a key type it does not know. This is the fault QuantumShift looks for first.
import { importJWK, jwtVerify } from 'jose';
import { main, serve } from './serve.mjs';

export function start({jwksUrl,issuer,audience,...options}) {
  async function load() {
    const {keys} = await (await fetch(jwksUrl)).json();
    const known = new Map();
    for (const key of keys) {
      if (key.kty!=='RSA') throw Error('Unsupported key type '+key.kty);
      known.set(key.kid,await importJWK(key,'RS256'));
    }
    return known;
  }
  return serve(async token=>{
    const known = await load();
    await jwtVerify(token,({kid})=>known.get(kid),{issuer,audience,algorithms:['RS256']});
  },options);
}
if (import.meta.main) await main('Sample app that rejects unknown keys',start);
