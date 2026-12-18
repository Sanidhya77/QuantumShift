// Run in its own Node 24.13 process. Only the pinned fixture's auth modules are loaded.
import assert from 'node:assert/strict'
import {createServer,get} from 'node:http'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {registerHooks,createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {generateKeyPair,exportJWK,SignJWT,calculateJwkThumbprint} from 'jose'

const dir=resolve(process.argv[2]), req=createRequire(resolve(dir,'package.json'))
const git=(...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),'7b00c1d7292190f2327e93bdcc7a0eabb0a26123')
assert.equal(git('status','--porcelain','--','src'),'')
const version=req('./node_modules/jose/package.json').version
assert(['6.1.3','6.3.1'].includes(version))
const {createRemoteJWKSet,jwtVerify}=req('jose')
const moduleURL=pathToFileURL(resolve(dir,'src/auth/middleware.ts')).href
registerHooks({resolve(spec,ctx,next) {
  return next(ctx.parentURL===moduleURL && spec==='./jwt'?'./jwt.ts':spec,ctx)
}})
const {createAccessMiddleware}=await import(moduleURL)
const {Hono}=req('hono')
const issuer='https://team.example.invalid',audience='course-api',email='test@example.invalid'
const env={CF_ACCESS_TEAM_DOMAIN:issuer,CF_ACCESS_AUD:audience}
const app=new Hono()
app.use('*',createAccessMiddleware({type:'json'}))
app.get('/login',c=>c.body(null,c.get('accessUser')?.email===email?204:409))
const algs=['RS256','ML-DSA-44']
const prior=readFileSync(new URL('../moltworker/evidence.csv',import.meta.url),'utf8').trim().split(/\r?\n/)
const fields=prior.shift().split(',')
const headerCases=prior.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],v])))
  .filter(r=>r.phase==='matrix'&&r.mode==='header'&&r.cap==='8000')
assert.equal(headerCases.length,54)
for(const r of headerCases) {
  assert(+r.fieldBytes + +r.pathBytes<8000 && +r.bytes<=8000 && r.status==='204')
}
let t=-1, cache, edgeTTL, origin, resolver, lookups, reason, entered, maxBytes=0
const epoch=1800000000, RealDate=Date
globalThis.Date=class extends RealDate {
  constructor(...a) { super(...(a.length?a:[globalThis.Date.now()])) }
  static now(){return (epoch+t)*1000}
}
const printError=console.error
console.error=(...args)=>{
  if(args[0]==='Access JWT verification failed:') reason=args[1]?.code
  else printError(...args)
}
const ids=keys=>keys?.map(k=>k.kid).join('')??'-'
const server=createServer({maxHeaderSize:8000},async (request,response)=>{
  if(request.url==='/keys') {
    lookups++
    if(!cache || t-cache.filled>=edgeTTL) cache={filled:t,keys:origin}
    response.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public, max-age='+edgeTTL,Age:t-cache.filled})
    response.end(JSON.stringify({keys:cache.keys}))
    return
  }
  assert.equal(request.url,'/login')
  entered++
  const bytes=request.rawHeaders.reduce((n,v)=>n+Buffer.byteLength(v),request.url.length)
  assert(bytes<8000 && bytes-request.url.length+2*request.rawHeaders.length<=8000)
  maxBytes=Math.max(maxBytes,bytes)
  let status
  if(!resolver) {
    const result=await app.request('http://fixture.invalid/login',{headers:request.headers},env)
    status=result.status
  } else {
    try {
      const {payload}=await jwtVerify(request.headers['cf-access-jwt-assertion'],resolver,
        {algorithms:algs,issuer,audience,requiredClaims:['exp','iat','sub']})
      assert.equal(payload.sub,'student')
      assert.equal(payload.email,email)
      status=204
    } catch(err) {
      if(!['ERR_JWKS_NO_MATCHING_KEY','ERR_JWT_EXPIRED','ERR_JWT_CLAIM_VALIDATION_FAILED'].includes(err.code)) throw err
      status=401
      reason=err.code
    }
  }
  response.writeHead(status).end()
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const port=server.address().port, url=new URL('http://127.0.0.1:'+port+'/keys')
const httpFetch=globalThis.fetch
globalThis.fetch=(input,options)=>{
  assert([issuer+'/cdn-cgi/access/certs',url.href].includes(String(input)))
  return httpFetch(url,{...options,redirect:'error'})
}
function client(){return createRemoteJWKSet(url,{cacheMaxAge:60000,cooldownDuration:30000})}
async function login(who,token,expect=204,code='') {
  resolver=who
  reason=''
  entered=0
  lookups=0
  const headers={'Cf-Access-Jwt-Assertion':token,Host:'fixture.invalid',Connection:'close'}
  const status=await new Promise((ok,fail)=>{
    get({host:'127.0.0.1',port,path:'/login',headers,agent:false},res=>{
      res.resume()
      res.on('end',()=>ok(res.statusCode))
    }).on('error',fail)
  })
  assert.equal(entered,1)
  if(expect!==null) {
    assert.equal(status,expect)
    assert.equal(reason,code)
  }
  return {status,reason,lookups,seen:ids(who?.jwks()?.keys??cache.keys)}
}
async function signer(kid,alg) {
  const {publicKey,privateKey}=await generateKeyPair(alg)
  const jwk={...await exportJWK(publicKey),kid,alg,use:'sig'}
  assert(!('d' in jwk))
  return {jwk,issue:(when,iss=issuer,aud=audience)=>new SignJWT({email,name:'Ada'})
    .setProtectedHeader({alg,kid,typ:'JWT'}).setIssuer(iss).setAudience(aud).setSubject('student')
    .setIssuedAt(epoch+when).setExpirationTime(epoch+when+900).sign(privateKey)}
}
const history=[], summary=[]
async function scenario(run,keys,delay,ttl,sweep) {
  const [A,B,C]=keys
  const pub=keys.map(k=>k.jwk)
  assert.equal(ids(pub),'ABC')
  assert.equal(new Set(await Promise.all(pub.map(k=>calculateJwkThumbprint(k)))).size,3)
  const [priorRSA,active,target,restored,badAud,badIss]=await Promise.all([
    A.issue(-121),B.issue(-120),B.issue(delay-1),C.issue(delay),C.issue(delay,issuer,'other'),
    C.issue(delay,'https://else.example.invalid')])
  edgeTTL=ttl
  cache=null
  t=-1
  origin=pub.slice(0,2)
  const longRunning=client()
  await login(longRunning,active)
  await login(null,priorRSA)
  assert.equal(ids(cache.keys),'AB')
  t=0
  origin=pub
  const clients=[]
  if(sweep) for(t=0;t<75;t++){
    const r=client()
    const {seen}=await login(r,active)
    assert.equal(lookups,1)
    clients.push({r,warm:t,age:t-cache.filled,first:seen})
  }
  t=delay
  const controls=[null,client(),longRunning]
  for(const who of controls) {
    const test=await login(who,restored)
    assert.equal(test.seen,'ABC')
    assert.deepEqual(await Promise.all((who?.jwks()?.keys??cache.keys).map(k=>calculateJwkThumbprint(k))),
                     await Promise.all(pub.map(k=>calculateJwkThumbprint(k))))
    await login(who,priorRSA)
    await login(who,target)
    await login(who,badAud,401,'ERR_JWT_CLAIM_VALIDATION_FAILED')
    await login(who,badIss,401,'ERR_JWT_CLAIM_VALIDATION_FAILED')
  }
  const pending=[]
  for(const {r,warm,age,first} of clients) {
    const cooling=r.coolingDown
    const result=await login(r,restored,null)
    assert((result.status===204 && !result.reason) ||
      (result.status===401 && result.reason==='ERR_JWKS_NO_MATCHING_KEY'))
    const row={delay,ttl,warm,age,first,cooling,...result,recoveredAt:null}
    history.push({run,row})
    if(result.status===401) pending.push({r,row})
    await login(r,priorRSA)
    await login(r,target)
  }
  // No newly minted C token and no forced refresh. Retry once a second until recovery.
  for(t=delay+1;t<=delay+60 && pending.some(p=>!p.row.recoveredAt);t++) {
    for(const p of pending.filter(p=>!p.row.recoveredAt)) {
      const result=await login(p.r,restored,null)
      if(result.status===204) p.row.recoveredAt=t
      else assert.equal(result.reason,'ERR_JWKS_NO_MATCHING_KEY')
    }
  }
  const checkExpiry=async (token,last)=>{
    t=last+899
    for(const who of controls) await login(who,token)
    t++
    for(const who of controls) await login(who,token,401,'ERR_JWT_EXPIRED')
  }
  await checkExpiry(priorRSA,-121)
  origin=pub.slice(1)
  await checkExpiry(target,delay-1)
  origin=[C.jwk]
  await checkExpiry(restored,delay)
  summary.push({run,delay,ttl,sweep,controls:'pass',individual:delay>Math.max(ttl,60,30),
    sumTTL:delay>=ttl+60,agePlusCooldown:delay>=ttl+Math.min(60,30),
    tested:clients.length,denied:pending.length,recovered:pending.filter(p=>p.row.recoveredAt).length})
}
try {
  for(let run=1;run<=3;run++){
    const keys=await Promise.all([signer('A','RS256'),signer('B','ML-DSA-44'),signer('C','RS256')])
    await scenario(run,keys,75,60,false)
    await scenario(run,keys,75,60,true)
    await scenario(run,keys,75,0,true)
    await scenario(run,keys,90,60,true)
  }
  const rows=n=>history.filter(h=>h.run===n).map(h=>h.row)
  assert.deepEqual(rows(1),rows(2))
  assert.deepEqual(rows(1),rows(3))
  console.log(JSON.stringify({version,node:process.version,maxBytes,summary,rows:rows(1)}))
} finally {
  globalThis.Date=RealDate
  globalThis.fetch=httpFetch
  console.error=printError
  server.close()
  server.closeAllConnections()
}
