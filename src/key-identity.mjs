import { generateKeyPair, exportJWK, calculateJwkThumbprint, SignJWT } from 'jose';
import { verifier } from '../example/course-api.mjs';

const alg='ML-DSA-44';
const policy={issuer:'https://campus.example',audience:'course-api',verifyWith:[alg]};
const originalId='key-'+alg;

async function signer(){
  const {publicKey,privateKey}=await generateKeyPair(alg);
  const jwk={...await exportJWK(publicKey),alg,use:'sig'};
  const thumbprint=await calculateJwkThumbprint(jwk);
  const issue=(kid,at)=>new SignJWT({role:'student'}).setProtectedHeader({alg,kid,typ:'at+jwt'})
    .setIssuer(policy.issuer).setAudience(policy.audience).setSubject('demo-student')
    .setIssuedAt(at).setExpirationTime(at+900).sign(privateKey);
  return {jwk,thumbprint,issue};
}

// The verifier sees explicitly supplied public snapshots. No key is persisted.
// All three cases use the same original key and both original sessions.
export async function keyIdentity(){
  const [first,replacement]=await Promise.all([signer(),signer()]);
  const original={...first.jwk,kid:originalId};
  const old=await first.issue(originalId,61);
  const control=await first.issue(originalId,63);
  const cases=[];
  for(const scenario of ['reused','retained','rotation']){
    const next=scenario==='retained'?first:replacement;
    const kid=scenario==='rotation'?originalId+'-next':originalId;
    const current={...next.jwk,kid};
    const before={keys:[original]};
    const after={keys:scenario==='rotation'?[original,current]:[current]};
    const sessions=[
      {issuer:'original',at:61,token:old},
      {issuer:'next',at:63,token:await next.issue(kid,63)},
      {issuer:'original',at:63,token:control}
    ];
    const cached=verifier(policy,before),fresh=verifier(policy,after);
    const check=api=>Promise.all(sessions.map(s=>api.verify(s.token,64)));
    const prior=await check(cached),newSnapshot=await check(fresh);
    cached.refresh(after);
    const refreshed=await check(cached);
    const rows=sessions.map(({issuer,at},i)=>({issuer,at,cached:prior[i],fresh:newSnapshot[i],refreshed:refreshed[i]}));
    const sameId=kid===originalId,sameMaterial=first.thumbprint===next.thumbprint;
    const conflict=sameId && !sameMaterial;
    const overlapReady=rows.every(r=>r.fresh==='accepted' && r.refreshed==='accepted');
    const cachedReady=rows.every(r=>r.cached==='accepted');
    cases.push({scenario,sameId,sameMaterial,conflict,overlapReady,cachedReady,rows,
      verdict:conflict || !overlapReady || !cachedReady?'BLOCKED':'READY'});
  }
  return {algorithm:alg,verifiedAt:64,cases};
}
