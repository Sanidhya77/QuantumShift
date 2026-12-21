import { Agent, createServer, get } from 'node:http';
import { once } from 'node:events';
import { generateKeyPair, jwtVerify, SignJWT } from 'jose';
import { alteredSignature, rejectionClaim } from './policy.mjs';

const issuer='https://campus.example', audience='course-api', epoch=1800000000;
const known=new Set(['ERR_JWT_EXPIRED','ERR_JOSE_ALG_NOT_ALLOWED','ERR_JWT_CLAIM_VALIDATION_FAILED',
  'ERR_JWS_SIGNATURE_VERIFICATION_FAILED']);

async function signer(alg) {
  const {privateKey,publicKey}=await generateKeyPair(alg);
  return {
    alg,publicKey,
    issue(at,ttl,aud=audience,iss=issuer) {
      return new SignJWT({role:'student'}).setProtectedHeader({alg,typ:'at+jwt'})
        .setIssuer(iss).setSubject('demo-student').setAudience(aud)
        .setIssuedAt(epoch+at).setExpirationTime(epoch+at+ttl).sign(privateKey);
    }
  };
}

// Model a verifier with an immediately applied algorithm policy, without key caches.
// One in-flight synthetic login per listener. No request supplies a clock or policy.
export async function replayRetirement(rules,change,requests) {
  const keys=await Promise.all([signer('RS256'),signer(rules.target)]);
  const [outgoing,incoming]=rules.direction==='forward'?keys:keys.reverse();
  const sessions=new Map();
  const ttl=rules.lifetimeSeconds;
  const incomingToken=await incoming.issue(change.retireAt,ttl);
  async function tokenFor(row) {
    if(row.name==='incoming') return incomingToken;
    if(row.name==='wrongAudience') return incoming.issue(row.issuedAt,ttl,'other-api');
    if(row.name==='wrongIssuer') return incoming.issue(row.issuedAt,ttl,audience,'https://other.invalid');
    if(row.name==='changedSignature') return alteredSignature(incomingToken);
    if(!sessions.has(row.issuedAt)) sessions.set(row.issuedAt,await outgoing.issue(row.issuedAt,ttl));
    return sessions.get(row.issuedAt);
  }

  let pending;
  const server=createServer({maxHeaderSize:4096},async (req,res)=>{
    const ctx=pending;
    if(!ctx || req.url!=='/login' || req.headers.authorization!=='Bearer '+ctx.token){
      res.writeHead(400).end();
      return;
    }
    const {at,control}=ctx.row;
    const allowed=control || at<change.retireAt ? keys : [incoming];
    try {
      const {payload}=await jwtVerify(req.headers.authorization.slice(7),
        ({alg})=>allowed.find(k=>k.alg===alg).publicKey,{
          issuer,audience,typ:'at+jwt',algorithms:allowed.map(k=>k.alg),
          requiredClaims:['sub','iat','exp'],currentDate:new Date((epoch+at)*1000),clockTolerance:0
        });
      const match=payload.sub==='demo-student' && payload.role==='student';
      ctx.identityMatch=match;
      ctx.actual=match?'accepted':'identity mismatch';
      res.writeHead(match?204:401).end();
    } catch(err) {
      if(known.has(err.code)) ctx.actual=err.code;
      ctx.claim=rejectionClaim(err);
      res.writeHead(ctx.actual?401:500).end();
    }
  });
  const agent=new Agent({keepAlive:true,maxSockets:1});
  const rows=[];
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    for(const row of requests){
      const token=await tokenFor(row);
      pending={row,token};
      const status=await new Promise((resolve,reject)=>{
        const req=get({host:'127.0.0.1',port:server.address().port,path:'/login',agent,
          headers:{authorization:'Bearer '+token}},res=>{
          res.once('error',reject);
          res.once('end',()=>resolve(res.statusCode));
          res.resume();
        });
        req.setTimeout(5000,()=>req.destroy(new Error('Loopback timeout')));
        req.once('error',reject);
      });
      const actual=status===431?'HTTP_431':pending.actual;
      const {claim=null,identityMatch=null}=pending;
      pending=null;
      if(!actual || (status!==431 && status!==(actual==='accepted'?204:401)))
        throw Error('Retirement verification did not complete');
      rows.push({...row,actual,status,claim,identityMatch,layer:status===431?'transport':'verification'});
    }
    return rows;
  } finally {
    agent.destroy();
    server.close();
    server.closeAllConnections();
  }
}
