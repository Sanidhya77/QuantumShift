// Research fixture only. Run in a separate process. No production configuration.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer, get } from 'node:http'
import { once } from 'node:events'
import { createRequire, registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { generateKeyPair, exportJWK, SignJWT, calculateJwkThumbprint } from 'jose'

const root = resolve(process.argv[2])
const git = (...args) => execFileSync('git', ['-C',root,...args],{encoding:'utf8'}).trim()
const commit = git('rev-parse','HEAD')
assert.equal(commit, '7b00c1d7292190f2327e93bdcc7a0eabb0a26123')
assert.equal(git('status','--porcelain','--','src'), '')
const fromApp = createRequire(resolve(root,'package.json'))
const version = fromApp('./node_modules/jose/package.json').version
assert(['6.1.3','6.3.1'].includes(version))
const middleware = pathToFileURL(resolve(root,'src/auth/middleware.ts')).href
registerHooks({ resolve(spec, ctx, next) {
  return next(ctx.parentURL === middleware && spec === './jwt' ? './jwt.ts' : spec,ctx)
}})
const {createAccessMiddleware} = await import(middleware)
const {adminUi} = await import(pathToFileURL(resolve(root,'src/routes/admin-ui.ts')).href)
const {Hono} = await import(pathToFileURL(fromApp.resolve('hono').replace(/dist[\\/]cjs[\\/]index\.js$/, 'dist/index.js')).href)
const issuer = 'https://team.example.invalid'
const audience = 'a'.repeat(64)
let assets = 0
const env = {CF_ACCESS_TEAM_DOMAIN:issuer, CF_ACCESS_AUD:audience, ASSETS:{
  async fetch(req) {
    assert.equal(req.url,'http://fixture.invalid/index.html')
    assets++
    return new Response(null,{status:204})
  }
}}
const email = 'student@example.invalid'
const base = 1800000000
let second = 0, keys = [], fetches = 0, entered = 0, reason = '', expectedName
const RealDate = Date
globalThis.Date = class extends RealDate {
  constructor(...a) { super(...(a.length ? a : [globalThis.Date.now()])) }
  static now() { return (base + second)*1000 }
}
// Supply only public keys. The app still constructs its own resolver and verifies signatures.
globalThis.fetch = async url => {
  assert.equal(String(url),issuer+'/cdn-cgi/access/certs')
  fetches++
  return Response.json({keys})
}
const printError = console.error
console.error = (...args) => {
  if (String(args[0]).includes('ExperimentalWarning:')) return printError(...args)
  if (args[0] !== 'Access JWT verification failed:') throw new Error('Unexpected log')
  reason = args[1]?.code || 'unexpected'
}
const app = new Hono()
app.use('*',createAccessMiddleware({type:'html',redirectOnMissing:true}))
app.use('*',async (c,next) => {
  const user = c.get('accessUser')
  if (user.email !== email || user.name !== expectedName) return c.body(null,409)
  return next()
})
app.route('/_admin',adminUi)
app.get('/',c => c.body(null,204))
const servers = new Map()
for (const cap of [8000,16384]) {
  const server = createServer({maxHeaderSize:cap},async (req,res)=>{
    entered++
    const r = await app.request('http://fixture.invalid'+req.url, {headers:req.headers},env)
    res.writeHead(r.status).end()
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  servers.set(cap,server)
}
const rows = []
const rsa = 'RS256', pq = 'ML-DSA-44'
const profiles = [['short','Ada']]
for (const n of [16,32,48,64]) {
  profiles.push(['ascii'+n, 'Alex Doe '.repeat(8).slice(0,n)],['utf8-'+n, '安田花子'.repeat(16).slice(0,n)])
}
const destinations = {
  root:'/',
  admin:'/_admin/',
  deep:'/_admin/?view=history&workspace=00000000-0000-4000-8000-000000000002&session=00000000-0000-4000-8000-000000000003'
}
async function send(token, mode, cap, name, route='root') {
  const path = destinations[route]
  const headers = {
    Host:'campus.example.invalid',Connection:'close',
    'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
    Accept:'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language':'en-US,en;q=0.9','Accept-Encoding':'gzip, deflate, br, zstd',
    'Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document','Sec-Fetch-Site':'same-origin'
  }
  if (mode !== 'cookie') headers['Cf-Access-Jwt-Assertion'] = token
  if (mode !== 'header') headers.Cookie = 'CF_Authorization='+token
  const bytes = Object.entries(headers).reduce((sum,[k,v])=>sum+Buffer.byteLength(k+': '+v+'\r\n'),0)
  const cookie = headers.Cookie?.length ?? 0
  const start = entered, before = fetches, assetStart = assets
  expectedName = name
  reason = ''
  const status = await new Promise((ok,fail)=>{
    get({hostname:'127.0.0.1',port:servers.get(cap).address().port,path,headers,agent:false},res=>{
      res.resume()
      res.on('end',()=>ok(res.statusCode))
    }).on('error',fail)
  })
  const hit = entered-start
  const assetReads = assets-assetStart
  assert.equal(assetReads,route!=='root' && status===204 ? 1 : 0)
  assert.equal(hit,status === 431 ? 0 : 1)
  if (status === 204) assert.equal(fetches-before,1)
  if (status === 401) assert(reason.startsWith('ERR_'))
  const fieldBytes = Object.entries(headers).reduce((n,[k,v])=>n+Buffer.byteLength(k+v),0)
  return {route,pathBytes:path.length,fieldBytes,bytes,cookie,staticPass:bytes<=cap && cookie<=4096,status,hit,lookups:fetches-before,assetReads,reason}
}
async function repeat(run) {
  async function signer(alg,kid) {
    const pair = await generateKeyPair(alg)
    const jwk = {...await exportJWK(pair.publicKey),alg,kid,use:'sig'}
    assert(!('d' in jwk))
    return {alg,jwk, async issue(when,name,aud=audience) {
      return new SignJWT({name,email,type:'app'}).setProtectedHeader({kid,alg,typ:'JWT'})
        .setIssuer(issuer).setAudience([aud]).setSubject('00000000-0000-4000-8000-000000000001')
        .setIssuedAt(base+when).setExpirationTime(base+when+900).sign(pair.privateKey)
    }}
  }
  const a = await signer(rsa,'rsa-key'), b = await signer(pq,'dsa-key')
  assert.notEqual(a.jwk.kid,b.jwk.kid)
  assert.notEqual(await calculateJwkThumbprint(a.jwk),await calculateJwkThumbprint(b.jwk))
  const both = [a.jwk,b.jwk]
  const old = await a.issue(59,'Ada'), fresh = await b.issue(60,'Ada')
  async function control(phase,at,published,token,alg,expected=204,error='',mode='header') {
    second = at
    keys = published
    const obs = await send(token,mode,8000,'Ada')
    rows.push({run,phase,at,alg,mode,expected,...obs})
    assert.equal(obs.status,expected,phase)
    if (error) assert.equal(obs.reason,error)
  }
  await control('initial',0,[a.jwk],await a.issue(0,'Ada'),rsa)
  await control('prepared',59,both,old,rsa)
  {
    await control('switch-old',60,both,old,rsa)
    await control('switch-new',60,both,fresh,pq)
    await control('wrong-audience',61,both,await b.issue(60,'Ada','wrong'),pq,401,'ERR_JWT_CLAIM_VALIDATION_FAILED')
    const last = await b.issue(119,'Ada')
    await control('rollback-existing',120,both,last,pq,204,'','both')
    await control('rollback-restored',120,both,await a.issue(120,'Ada'),rsa,204,'','both')
    await control('rollback-before-exp',1018,both,last,pq)
    await control('rollback-at-exp',1019,both,last,pq,401,'ERR_JWT_EXPIRED')
    await control('before-exp',958,both,old,rsa)
    await control('at-exp',959,both,old,rsa,401,'ERR_JWT_EXPIRED')
    await control('retired-target',960,[b.jwk],await b.issue(959,'Ada'),pq)
  }
  for (const [profile,name] of profiles) {
    for (const signer of [a,b]) {
      const token = await signer.issue(signer===a ? 59 : 60,name)
      keys = both
      second = 61
      for (const mode of ['header','cookie','both']) {
        const sampled = profile==='short' || (mode!=='both' && profile.endsWith('64'))
        for (const cap of [8000,16384]) {
          for (const route of Object.keys(destinations)) {
            const result = await send(token,mode,cap,name,route)
            rows.push({run,phase:'matrix',profile,alg:signer.alg,mode,sampled,cap,tokenBytes:token.length,...result})
          }
        }
      }
    }
  }
}
try {
  for (let run=1;run<=3;run++) await repeat(run)
  console.log(JSON.stringify({commit,node:process.version,version,rows},null,2))
} finally {
  console.error = printError
  globalThis.Date = RealDate
  for(const s of servers.values()) s.close()
}
