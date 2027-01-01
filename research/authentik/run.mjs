// Tests QuantumShift with a real login server, authentik. Start it first with start.sh. Takes about a minute.
//   node research/authentik/run.mjs > research/authentik/results.json
// OLD_PYJWT and NEW_PYJWT can name two Python programs that have PyJWT 2.4.0 and 2.15.1, for the Python sample.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { examine } from '../../src/key/examine.mjs';
import { cookieLimit, meaning } from '../../src/check/decide.mjs';
import { parseTarget, send } from '../../src/check/target.mjs';
import { allowOnly, api, certificate, createApp, createPerson, createSource, ready, signIn, signWith } from './authentik.mjs';

const root = fileURLToPath(new URL('../..',import.meta.url));
const say = line => console.error(line);
const list = async address => (await fetch(address)).json();
const sum = (many,pick) => many.map(pick);

// 1. One sign-in for each kind of key.
async function sizes(person) {
  const kinds = [['rsa','RS256'],['mldsa44','ML-DSA-44'],['mldsa65','ML-DSA-65'],['mldsa87','ML-DSA-87']];
  return Promise.all(kinds.map(async ([kind,alg])=>{
    const app = await createApp('size-'+kind,await certificate(kind)), tokens = await signIn(app,person);
    const {protectedHeader} = await jwtVerify(tokens.access_token,createRemoteJWKSet(new URL(app.keys)),{issuer:app.issuer, audience:app.clientId, algorithms:[alg]});
    const keys = await list(app.keys), {verdict,keys:[key]} = examine(JSON.stringify(keys));
    return {alg, signedWith:protectedHeader.alg, keysInList:keys.keys.length, kty:keys.keys[0].kty, checkKey:verdict, checkKeyKind:key.kind,
      accessToken:tokens.access_token.length, idToken:tokens.id_token.length, keyListBytes:JSON.stringify(keys).length, fitsInCookie:'session='.length+tokens.access_token.length<=cookieLimit};
  }));
}

// 2. Real sample apps read authentik's key list while its signing key changes.
const python = [['OLD_PYJWT','Python, PyJWT 2.4.0'],['NEW_PYJWT','Python, PyJWT 2.15.1']].filter(([name])=>process.env[name]).map(([name,title])=>[title,process.env[name],'examples/apps/python-app.py']);
const samples = [['Accepts both keys',process.execPath,'examples/apps/both.mjs'],['Accepts RSA only',process.execPath,'examples/apps/rsa-only.mjs'],['Stops at an unknown key',process.execPath,'examples/apps/strict.mjs'],...python];
let port = 3100;
async function startApps({keys,issuer,clientId}) {
  return Promise.all(samples.map(async ([name,program,file])=>{
    const url = 'http://127.0.0.1:'+port+'/api/me';
    const open = () => {
      const child = spawn(program,[file],{cwd:root, stdio:'ignore', env:{...process.env, PORT:new URL(url).port, JWKS_URL:keys, ISSUER:issuer, AUDIENCE:clientId}});
      return child;
    };
    port++;
    const app = {name, url, child:null, async restart() { if (app.child) { const over = once(app.child,'exit'); app.child.kill(); await over; } app.child = open(); for (let i = 0; i<100; i++) { if ((await send(parseTarget(url),null)).status) return; await new Promise(done=>setTimeout(done,100)); } throw Error(name+' did not start'); }};
    await app.restart();
    return app;
  }));
}
// A restarted app holds no old key list, as after a deployment.
async function ask(apps, logins) {
  await Promise.all(apps.map(app=>app.restart()));
  return Object.fromEntries(await Promise.all(apps.map(async app=>{
    const answers = {};
    for (const [name,token] of Object.entries(logins)) if (token) answers[name] = meaning(await send(parseTarget(app.url),token));
    return [app.name,answers];
  })));
}
async function change(person, oldKey, newKey, listFor) {
  const app = await createApp('switch',oldKey), stages = [];
  const ours = await listFor(app), apps = await startApps({...app, keys:ours.address});
  const stage = async (name,logins) => { const answers = await ask(apps,logins); stages.push({name, list:sum((await list(ours.address)).keys,key=>key.alg), answers}); };
  try {
    const before = (await signIn(app,person)).access_token;
    await stage('before the switch',{old:before});
    if (ours.add) { await ours.add(newKey); await stage('new key published, RSA still signs',{old:before}); }
    await signWith(app,newKey);
    const after = (await signIn(app,person)).access_token;
    await stage('authentik signs with ML-DSA-44',{old:before, new:after});
    await signWith(app,oldKey);
    await stage('switched back to RSA',{old:before, new:after});
    return stages;
  } finally { for (const {child} of apps) child.kill(); ours.close?.(); }
}
const own = async app => ({address:app.keys});
// A key list in front of authentik that holds both keys. Each key still comes from authentik, which publishes the new one under a second app.
function joined(newFirst) {
  return async app => {
    const first = (await list(app.keys)).keys; let keys = first;
    const server = createServer((req,res)=>res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({keys})));
    server.listen(0,'127.0.0.1'); await once(server,'listening');
    return {address:'http://127.0.0.1:'+server.address().port+'/keys', close:()=>{ server.close(); server.closeAllConnections(); },
      async add(newKey) { const more = (await list((await createApp('next-key',newKey)).keys)).keys; keys = newFirst ? [...more,...first] : [...first,...more]; }};
  };
}

async function quantumshift(options, env) {
  const child = spawn(process.execPath,['cli.mjs','check-app','--json','--url','http://127.0.0.1:3000/api/me',...options],{cwd:root, stdio:['ignore','pipe','ignore'], env:{...process.env, ...env}});
  let out = '';
  for await (const part of child.stdout) out += part;
  if (!out) throw Error('The check gave no result.');
  return JSON.parse(out);
}

// 3. An app that keeps the login in a cookie, checked with a short login, with the details that authentik adds, and with QuantumShift's normal test login.
async function cookie(person, rsa) {
  const app = await createApp('cookie',rsa), {access_token} = await signIn(app,person);
  const {iss,aud,sub,iat,exp,nbf,...details} = JSON.parse(Buffer.from(access_token.split('.')[1],'base64url'));
  const found = {};
  for (const [name,claims,length] of [['asShortAsPossible',{},['--login-length','0']],['withAuthentikDetails',details,['--login-length','0']],['normal',{},[]]]) {
    const {verdict,checks} = await quantumshift(['--cookie','session','--claims',JSON.stringify(claims),...length,'--start','node examples/apps/both.mjs'],{LOGIN_COOKIE:'session'});
    found[name] = {verdict, quantumLogin:checks.find(({id})=>id==='quantum').size, checks:sum(checks,({id,result})=>({id,result}))};
  }
  return {...found, detailNames:Object.keys(details)};
}

// 4. QuantumShift's own check, with authentik as the app that reads the logins.
async function asApp(rsa, withRule) {
  const slug = 'quantumshift-'+Date.now().toString(36), host = 'http://host.docker.internal:4310', keys = host+'/keys';
  const source = await createSource(slug), app = await createApp('federated',rsa,{client_type:'confidential', jwt_federation_sources:[source.pk]});
  if (withRule) await allowOnly(app,{issuer:host, audience:'my-app'});
  const {verdict,setup,checks,attacks} = await quantumshift(['--attacks','--container','--start','node research/authentik/gate-app.mjs'],{SOURCE:slug, CLIENT_ID:app.clientId, KEYS_FOR_AUTHENTIK:keys});
  return {verdict, ...(setup && {setup}), checks:sum(checks ?? [],({id,result,status,reason})=>({id,result,status,...(reason && {reason})})),
    attacks:attacks && {verdict:attacks.verdict, checks:sum(attacks.checks,({id,result,attempts})=>({id,result,tried:attempts.length,accepted:attempts.filter(({accepted})=>accepted).map(({how})=>how)}))}};
}

await ready();
const only = process.env.ONLY?.split(','), wants = part => !only || only.includes(part);
const person = await createPerson(), [rsa,quantum] = await Promise.all([certificate('rsa'),certificate('mldsa44')]);
const results = {version:1, date:new Date().toISOString().slice(0,10), node:process.version, authentik:(await api('GET','admin/version/')).version_current};
if (wants('sizes')) { results.sizes = await sizes(person); say(JSON.stringify(results.sizes,null,1)); }
if (wants('switch')) {
  const [alone,last,first] = await Promise.all([own,joined(false),joined(true)].map(listFor=>change(person,rsa,quantum,listFor)));
  Object.assign(results,{switch:alone, switchWithBothKeysNewLast:last, switchWithBothKeysNewFirst:first});
}
if (wants('cookie')) { results.cookie = await cookie(person,rsa); say(JSON.stringify(results.cookie,null,1)); }
if (wants('asApp')) {
  results.asApp = {asInstalled:await asApp(rsa,false), withClaimRule:await asApp(rsa,true)};
  say(JSON.stringify(results.asApp,null,1));
}
console.log(JSON.stringify(results,null,1));
