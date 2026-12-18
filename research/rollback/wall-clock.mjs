// Independent real-time replication. No fake dates, app code, live endpoints or real credentials.
import {createServer} from 'node:http'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {generateKeyPair,exportJWK,SignJWT,jwtVerify,createRemoteJWKSet} from 'jose'
import {strict as assert} from 'node:assert'
const issuer='https://fixture.invalid', audience='course-api'
async function key(alg,kid) {
  const pair=await generateKeyPair(alg)
  const jwk={...await exportJWK(pair.publicKey),kid,alg,use:'sig'}
  return {jwk,sign:()=>new SignJWT({}).setProtectedHeader({kid,alg}).setSubject('student')
    .setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime('900s').sign(pair.privateKey)}
}
const [A,B,C]=await Promise.all([key('RS256','A'),key('ML-DSA-44','B'),key('RS256','C')])
let start, filled, body, reads=0
const delayed=process.argv.includes('--in-flight')
const elapsed=()=>Math.round(performance.now()-start)
const server=createServer(async (req,res)=>{
  const now=elapsed()
  if (!body || now-filled>=60000) {
    filled=now
    body=JSON.stringify({keys:now<0?[A.jwk,B.jwk]:[A.jwk,B.jwk,C.jwk]})
  }
  reads++
  const snapshot=body
  res.writeHead(200,{'content-type':'application/json','cache-control':'public, max-age=60',
    age:Math.floor((now-filled)/1000)})
  if(req.url==='/slow' && now<60000) {
    res.flushHeaders()
    await wait(3000)
  }
  res.end(snapshot)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url=new URL('http://127.0.0.1:'+server.address().port+'/keys')
const client=(endpoint=url)=>createRemoteJWKSet(endpoint,{cacheMaxAge:60000,cooldownDuration:30000})
const warm=client(),cold=client(), rows=[]
async function check(name,resolver,token) {
  const atMs=elapsed(),before=reads
  let outcome='accepted'
  try {
    const {payload}=await jwtVerify(token,resolver,{issuer,audience,algorithms:['RS256','ML-DSA-44']})
    assert.equal(payload.sub,'student')
  } catch(error) {
    if(error.code!=='ERR_JWKS_NO_MATCHING_KEY') throw error
    outcome=error.code
  }
  rows.push({name,atMs,completedMs:elapsed(),filledMs:filled,lookups:reads-before,ids:resolver.jwks().keys.map(k=>k.kid).join(''),outcome})
}
const until=async ms=>{while(elapsed()<ms) await wait(Math.max(1,ms-elapsed()))}
try {
  const active=await B.sign()
  start=performance.now()+1000
  await check('prime',client(),active)
  const slow=client(new URL('/slow',url))
  await until(delayed?58000:50000)
  await check('warm-B',warm,active)
  if(delayed) await check('slow-B',slow,active)
  await until(delayed?90000:75000)
  const restored=await C.sign()
  await check('fresh-C',cold,restored)
  await check('warm-C',warm,restored)
  if(delayed) await check('slow-C',slow,restored)
  await check('warm-B-at-rollback',warm,active)
  await until(delayed?94000:81500)
  await check('same-C-retry',delayed?slow:warm,restored)
  console.log(JSON.stringify(rows,null,2))
} finally { server.close() }
