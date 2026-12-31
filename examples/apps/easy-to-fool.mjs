// Passes all six switch checks and still falls for forged logins. Every fault here has been a real one. Never copy this.
//   FAULTS=none,secret,own-key,own-list,claims,time   chooses which faults it has. The default is all of them.
import { createPublicKey, createHmac } from 'node:crypto';
import { createRemoteJWKSet, decodeJwt, decodeProtectedHeader, importJWK, jwtVerify } from 'jose';
import { main, serve } from './serve.mjs';

const all = ['none','secret','own-key','own-list','claims','time'];
export function start({jwksUrl,issuer,audience,faults=(process.env.FAULTS ?? all.join()).split(','),...options}) {
  const has = fault => faults.includes(fault);
  const remote = address => createRemoteJWKSet(new URL(address),{cacheMaxAge:0, cooldownDuration:0});
  const keys = remote(jwksUrl), rules = {algorithms:['RS256','ML-DSA-44'], ...(!has('claims') && {issuer,audience})};
  return serve(async token=>{
    const header = decodeProtectedHeader(token);
    if (/^none$/i.test(header.alg) && has('none')) { if (decodeJwt(token).exp*1000<Date.now()) throw Error('Expired'); return; }
    if (header.alg==='HS256' && has('secret')) {
      // The library gets one key for every algorithm, so the public key becomes the password.
      const jwk = (await (await fetch(jwksUrl)).json()).keys.find(({kid})=>kid===header.kid);
      const secret = jwk.kty==='AKP' ? Buffer.from(jwk.pub,'base64url') : createPublicKey({key:jwk,format:'jwk'}).export({type:'spki',format:'pem'});
      const [head,body,signature] = token.split('.');
      if (createHmac('sha256',secret).update(head+'.'+body).digest('base64url')!==signature) throw Error('Wrong signature');
      return;
    }
    if (header.jwk && has('own-key')) return jwtVerify(token,await importJWK(header.jwk,header.alg),rules);
    if (header.jku && has('own-list')) return jwtVerify(token,remote(header.jku),rules);
    try { await jwtVerify(token,keys,rules); }
    catch (error) { if (!(has('time') && error.claim==='nbf')) throw error; }
  },options);
}
if (import.meta.main) await main('Sample app that falls for forged logins',start);
