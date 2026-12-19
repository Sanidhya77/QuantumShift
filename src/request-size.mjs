// Reproduce the synthetic request shapes from research/moltworker/replay.mjs.
// The HTTP server and identity handler below are local reference components.
import { createServer, get } from 'node:http';
import { once } from 'node:events';
import { generateKeyPair, SignJWT, jwtVerify } from 'jose';

const routes={
  root:'/', admin:'/_admin/',
  deep:'/_admin/?view=history&workspace=00000000-0000-4000-8000-000000000002&session=00000000-0000-4000-8000-000000000003'
};
const issuer='https://team.example.invalid', audience='a'.repeat(64);
const email='student@example.invalid', subject='00000000-0000-4000-8000-000000000001';
const epoch=1800000000;
export const profiles=['short',...[16,32,48,64].flatMap(n=>['ascii'+n,'utf8-'+n])];

function headersFor(token,mode){
  const headers={
    Host:'campus.example.invalid',Connection:'close',
    'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
    Accept:'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language':'en-US,en;q=0.9','Accept-Encoding':'gzip, deflate, br, zstd',
    'Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document','Sec-Fetch-Site':'same-origin'
  };
  if(mode!=='cookie') headers['Cf-Access-Jwt-Assertion']=token;
  if(mode!=='header') headers.Cookie='CF_Authorization='+token;
  return headers;
}

export async function requestSize({profile,cap}){
  const size=Number(profile.slice(5));
  const name=profile==='short'?'Ada':profile.startsWith('ascii')?
    'Alex Doe '.repeat(8).slice(0,size):'安田花子'.repeat(16).slice(0,size);
  const rows=[];
  let pending;
  const server=createServer({maxHeaderSize:cap},async(req,res)=>{
    const ctx=pending;
    const token=req.headers['cf-access-jwt-assertion']??req.headers.cookie?.slice('CF_Authorization='.length);
    if(!ctx || token!==ctx.token || req.url!==ctx.path){
      res.writeHead(400).end();
      return;
    }
    ctx.entered=true;
    try{
      const {payload}=await jwtVerify(token,ctx.publicKey,{
        algorithms:[ctx.alg],issuer,audience,subject,typ:'JWT',requiredClaims:['iat','exp'],
        currentDate:new Date((epoch+ctx.at)*1000)
      });
      ctx.actual=payload.email===email && payload.name===name?'accepted':'identity mismatch';
    }catch(err){
      if(!['ERR_JWT_EXPIRED','ERR_JWT_CLAIM_VALIDATION_FAILED'].includes(err.code)){
        res.writeHead(500).end();
        return;
      }
      ctx.actual=err.code;
    }
    res.writeHead(ctx.actual==='accepted'?204:401).end();
  });

  async function send(alg,publicKey,token,mode,route,probe='login'){
    const path=routes[route],headers=headersFor(token,mode);
    const fields=Object.entries(headers);
    const fieldBytes=fields.reduce((n,[k,v])=>n+Buffer.byteLength(k+v),0);
    const bytes=fieldBytes+4*fields.length;
    const pathBytes=Buffer.byteLength(path),parserBytes=fieldBytes+pathBytes;
    const cookie=headers.Cookie?.length??0;
    const ctx=pending={alg,publicKey,token,path,entered:false,at:probe==='expiry'?960:61};
    const status=await new Promise((resolve,reject)=>{
      const request=get({host:'127.0.0.1',port:server.address().port,path,headers,agent:false},res=>{
        res.on('error',reject);
        res.once('end',()=>resolve(res.statusCode));
        res.resume();
      });
      request.setTimeout(5000,()=>request.destroy(new Error('Local request timed out')));
      request.once('error',reject);
    });
    pending=null;
    if(status===431?ctx.entered:!ctx.actual) throw Error('Unexpected fixture response');
    const expected={login:'accepted',expiry:'ERR_JWT_EXPIRED',audience:'ERR_JWT_CLAIM_VALIDATION_FAILED'}[probe];
    rows.push({alg,mode,route,probe,tokenBytes:token.length,bytes,cookie,fieldBytes,pathBytes,parserBytes,
      headersFit:bytes<=cap && cookie<=4096,parserFit:parserBytes<cap,
      status,entered:ctx.entered,actual:ctx.actual??'HTTP_431',expected});
  }

  try{
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    for(const [alg,kid,issued] of [['RS256','rsa-key',59],['ML-DSA-44','dsa-key',60]]){
      const {privateKey,publicKey}=await generateKeyPair(alg);
      const sign=aud=>new SignJWT({name,email,type:'app'}).setProtectedHeader({kid,alg,typ:'JWT'})
        .setIssuer(issuer).setAudience([aud]).setSubject(subject).setIssuedAt(epoch+issued)
        .setExpirationTime(epoch+issued+900).sign(privateKey);
      const token=await sign(audience);
      for(const mode of ['both','header','cookie']){
        for(const route of Object.keys(routes))await send(alg,publicKey,token,mode,route);
      }
      if(alg==='ML-DSA-44'){
        await send(alg,publicKey,token,'header','deep','expiry');
        await send(alg,publicKey,await sign('wrong'),'header','deep','audience');
      }
    }
  }finally{
    server.close();
    server.closeAllConnections();
  }
  const target=rows.filter(r=>r.alg==='ML-DSA-44' && r.mode==='both');
  const comparison=rows.filter(r=>r.alg==='ML-DSA-44' && r.mode==='header');
  const pass=r=>r.actual===r.expected && r.status===(r.expected==='accepted'?204:401);
  const baselineReady=rows.filter(r=>r.alg==='RS256' && r.mode==='both').every(pass);
  const controlsReady=rows.filter(r=>r.probe!=='login').every(pass);
  const blocked=!target.every(pass) || !controlsReady;
  const headerOnlyReady=comparison.every(pass);
  const verdict=blocked?'BLOCKED':baselineReady?'READY':'INCOMPLETE';
  return {profile,cap,nameBytes:Buffer.byteLength(name),verdict,baselineReady,controlsReady,headerOnlyReady,rows};
}
