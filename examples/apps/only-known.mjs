// Ready for ML-DSA-44, but it still rejects the whole key list when it finds any other key that it does not know.
// The same lockout comes back with the next new kind of key. Never copy this.
//   FAULTS=type,algorithm,curve   chooses which unknown keys it trips over. The default is all of them.
import { importJWK, jwtVerify } from 'jose';
import { main, serve } from './serve.mjs';

const names = {RSA:['RS256'], AKP:['ML-DSA-44'], EC:['P-256','P-384','P-521']};
function problem(key) {
  if (!names[key.kty]) return 'type';
  if (key.kty==='AKP' && !names.AKP.includes(key.alg)) return 'algorithm';
  return key.kty==='EC' && !names.EC.includes(key.crv) ? 'curve' : null;
}
export function start({jwksUrl,issuer,audience,faults=(process.env.FAULTS ?? 'type,algorithm,curve').split(','),...options}) {
  async function load() {
    const {keys} = await (await fetch(jwksUrl)).json(), known = new Map();
    for (const key of keys) {
      const found = problem(key);
      if (faults.includes(found)) throw Error('Unsupported key');
      if (!found) known.set(key.kid,await importJWK(key,key.alg ?? 'RS256'));
    }
    return known;
  }
  return serve(async token=>{
    const known = await load();
    await jwtVerify(token,({kid})=>known.get(kid),{issuer,audience,algorithms:['RS256','ML-DSA-44']});
  },options);
}
if (import.meta.main) await main('Sample app that knows only today’s keys',start);
