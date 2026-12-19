import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { readFile } from 'node:fs/promises';
import { generateKeyPair, exportJWK, SignJWT, jwtVerify, createRemoteJWKSet, jwksCache } from 'jose';

const issuer='https://fixture.invalid', audience='course-api';
async function key(kid,alg){
  const {publicKey,privateKey}=await generateKeyPair(alg);
  const jwk={...await exportJWK(publicKey),kid,alg,use:'sig'};
  const sign=()=>new SignJWT({}).setProtectedHeader({kid,alg}).setSubject('student')
    .setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime('900s').sign(privateKey);
  return {jwk,sign};
}

// No overridden clocks. performance.now schedules work. jose supplies its own
// cache update time in epoch milliseconds, mapped to the same origin below.
export async function observe(){
  const [A,B,C]=await Promise.all([key('A','RS256'),key('B','ML-DSA-44'),key('C','RS256')]);
  const [prior,active]=await Promise.all([A.sign(),B.sign()]);
  const jose=JSON.parse(await readFile(new URL('../../node_modules/jose/package.json',import.meta.url),'utf8')).version;
  const reads=[],rows=[];
  let zero,epoch,cache;
  const elapsed=()=>Math.round(performance.now()-zero);
  const until=async ms=>{while(elapsed()<ms)await wait(Math.max(1,ms-elapsed()));};
  const names=['prime','immediate','delayed','independent','fresh'];
  const server=createServer(async(req,res)=>{
    const client=req.url.slice(1);
    if(!names.includes(client) || req.method!=='GET') return res.writeHead(404).end();
    const selectedMs=elapsed();
    if(!cache || selectedMs-cache.filledMs>=60000){
      const keys=selectedMs<0?[A.jwk,B.jwk]:[A.jwk,B.jwk,C.jwk];
      cache={filledMs:selectedMs,ids:keys.map(k=>k.kid).join(''),body:JSON.stringify({keys})};
    }
    const snapshot=cache;
    const hold=['delayed','independent'].includes(client) && !reads.some(x=>x.client===client);
    const record={client,selectedMs,filledMs:snapshot.filledMs,ids:snapshot.ids};
    reads.push(record);
    res.writeHead(200,{'content-type':'application/json','cache-control':'public, max-age=60',
      age:Math.floor((selectedMs-snapshot.filledMs)/1000)});
    if(hold){
      res.flushHeaders();
      await wait(3000);
    }
    record.releasedMs=elapsed();
    res.end(snapshot.body);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    const clients=new Map();
    for(const name of names){
      const local={};
      const url=new URL('http://127.0.0.1:'+server.address().port+'/'+name);
      const resolver=createRemoteJWKSet(url,{cacheMaxAge:60000,cooldownDuration:30000,
        timeoutDuration:5000,[jwksCache]:local});
      clients.set(name,{resolver,local});
    }
    async function check(name,client,token){
      const {resolver,local}=clients.get(client);
      const count=()=>reads.filter(x=>x.client===client).length;
      const before=count();
      const row={name,client,atMs:elapsed(),coolingBefore:resolver.coolingDown};
      rows.push(row);
      try {
        const {payload}=await jwtVerify(token,resolver,{issuer,audience,algorithms:['RS256','ML-DSA-44']});
        row.outcome=payload.sub==='student'?'accepted':'identity mismatch';
      } catch(error) {
        row.outcome=error.code==='ERR_JWKS_NO_MATCHING_KEY'?error.code:
          error.code==='ERR_JWKS_TIMEOUT'?'ERR_JWKS_TIMEOUT':'verification error';
      }
      row.completedMs=elapsed();
      row.installedMs=Number.isFinite(local.uat)?local.uat-epoch:null;
      row.lookups=count()-before;
      row.ids=resolver.jwks()?.keys.map(k=>k.kid).join('')??'';
    }
    zero=performance.now()+1000;
    epoch=Date.now()+1000;
    await check('prime','prime',active);
    await until(58000);
    await Promise.all(['immediate','delayed','independent'].map(name=>check('warm-'+name,name,active)));
    await until(90000);
    const restored=await C.sign();
    await check('fresh-C','fresh',restored);
    await check('immediate-C','immediate',restored);
    await check('delayed-C','delayed',restored);
    await check('prior-A','delayed',prior);
    await check('active-B','delayed',active);
    await until(93000);
    await check('independent-C','independent',await C.sign());
    await until(94000);
    await check('same-C-retry','delayed',restored);
    return {clock:'elapsed',node:process.version,jose,wallDriftMs:Date.now()-epoch-elapsed(),reads,rows};
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

if(import.meta.main)console.log(JSON.stringify(await observe(),null,2));
