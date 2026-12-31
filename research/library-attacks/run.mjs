// Sends the eight forged logins of check-app to all 27 login libraries, in both snapshots of research/libraries.
// Every login is checked in a new process. Install the libraries first, see research/libraries/README.md.
//   node research/library-attacks/run.mjs <folder with the installed libraries> > research/library-attacks/results.json
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { attacks, forge, strangerList } from '../../src/check/attacks.mjs';
import { libraries } from '../libraries/list.mjs';
import { runners } from '../libraries/measure.mjs';

const folder = resolve(process.argv[2] ?? 'tmp/libraries'), only = process.env.ONLY?.split(','), audience = 'my-app';
// "named" is the setup of research/libraries: RS256 is the only allowed algorithm wherever the library can be told so.
// "bare" leaves out the algorithm and the claim checks that our own few lines add. Only these setups change when it is left out:
const canBeBare = new Set(['jwks-rsa','express-oauth2-jwt-bearer','get-jwks','node-jose','python-jose','authlib','joserfc','jwcrypto','go-oidc','golang-jwt','spring-security','jose4j','ruby-jwt','json-jwt','php-jwt','web-token','identitymodel']);

const make = async (alg,kid) => { const pair = await generateKeyPair(alg); return {alg, kid, privateKey:pair.privateKey, jwk:{...await exportJWK(pair.publicKey), kid, alg, use:'sig'}}; };
const rsa = await make('RS256','rsa-1'), quantum = await make('ML-DSA-44','pq-1'), stranger = await make('RS256','stranger-1');
const {alg:_,...unnamed} = rsa.jwk;
// Many real lists leave out which algorithm a key is for. That is the harder case for "public key used as a password".
const lists = {rsaOnly:[rsa], rsaWithoutAlg:[{...rsa,served:unnamed}], newKeyLast:[rsa,quantum], newKeyFirst:[quantum,rsa]};
const server = createServer((req,res)=>{
  const list = lists[req.url.split('/')[1]];
  res.writeHead(list ? 200 : 404,{'Content-Type':'application/json'}).end(JSON.stringify({keys:(list ?? []).map(({jwk,served})=>served ?? jwk)}));
}).listen(0,'127.0.0.1');
await once(server,'listening');
const origin = 'http://127.0.0.1:'+server.address().port, now = () => Math.floor(Date.now()/1000);

let free = 4; const waiting = [];
async function limited(task) {
  if (free) free--; else await new Promise(go=>waiting.push(go));
  try { return await task(); } finally { waiting.length ? waiting.shift()() : free++; }
}

async function test([kind,id], edition, setup, list) {
  const cwd = join(folder,edition,kind), [command,...rest] = runners[kind].run((...path)=>join(folder,edition,...path)), issuer = origin+'/'+list;
  const good = async (key,{kid=key.kid,claims={},header={}}={}) => ({token:await new SignJWT({iss:issuer,aud:audience,sub:'test-user',iat:now(),exp:now()+1800,...claims}).setProtectedHeader({alg:key.alg,...(kid!==null && {kid}),typ:'JWT',...header}).sign(key.privateKey)});
  const check = token => limited(async()=>{
    const env = {...process.env, ...(setup==='bare' && {BARE:'1'}), LIBRARY:id, MODULES:cwd, JWKS_URL:issuer+'/keys', ISSUER:issuer, AUDIENCE:audience, TOKEN:token};
    const {stdout} = await promisify(execFile)(command,rest,{env,cwd,timeout:60000}).catch(error=>({stdout:'BROKEN '+(error.stderr || error.message)}));
    const text = stdout.trim().split('\n').at(-1);
    return {accepted:text==='ACCEPTED', broken:!/^(ACCEPTED$|REFUSED )/.test(text), reason:text==='ACCEPTED' ? null : text.replaceAll(origin,'').replace(/^REFUSED /,'').replace(/[\w-]{80,}/g,'…').slice(0,160)};
  });
  // Good logins must work, and a login signed by a stranger must not. Otherwise a refusal below means nothing.
  const [plain,started,fake,expired,newKey] = await Promise.all([good(rsa),good(rsa,{claims:{nbf:now()-60}}),good(stranger,{kid:rsa.kid}),good(rsa,{claims:{iat:now()-7200,exp:now()-3600}}),good(quantum)].map(async made=>check((await made).token)));
  if (!plain.accepted) return {testable:false, reason:plain.reason, attacks:{}};
  const outside = await strangerList(stranger.jwk), found = {};
  try {
    for (const {id:attack} of attacks) {
      const made = await forge(attack,{good, keys:newKey.accepted && !list.startsWith('rsa') ? [rsa,quantum] : [rsa], published:lists[list], stranger, listAddress:outside.address});
      const answers = await Promise.all(made.map(async({token,how})=>({how,...await check(token)})));
      const fetched = attack==='own-list' && outside.wasRead(), open = answers.filter(({accepted})=>accepted);
      found[attack] = {result:open.length || fetched ? 'LET_IN' : answers.some(({broken})=>broken) ? 'UNCLEAR' : 'REFUSED', sent:answers.length, letIn:open.map(({how})=>how), ...(fetched && {fetched}), reasons:[...new Set(answers.map(({reason})=>reason).filter(Boolean))]};
    }
  } finally { outside.close(); }
  const after = await check((await good(rsa)).token);
  return {testable:started.accepted && !fake.accepted && after.accepted, ...(!(started.accepted && !fake.accepted && after.accepted) && {reason:'a control login gave the wrong answer'}), quantumLogin:newKey.accepted, refusesExpired:!expired.accepted, attacks:found};
}

const results = [];
await Promise.all(libraries.filter(([,id])=>!only || only.includes(id)).flatMap(([kind,id,name,newest,old],place)=>[['now',newest],['2024',old]].map(async([edition,version],side)=>{
  const row = {id, name, language:runners[kind].language, snapshot:edition==='now' ? '2026-12' : '2024-12', version, setups:{}};
  for (const setup of canBeBare.has(id) ? ['named','bare'] : ['named']) {
    row.setups[setup] = Object.fromEntries(await Promise.all(Object.keys(lists).map(async list=>[list,await test([kind,id],edition,setup,list)])));
    for (const [list,{testable,reason,attacks:found}] of Object.entries(row.setups[setup])) console.error(name,version,setup,list,testable ? Object.entries(found).filter(([,{result}])=>result!=='REFUSED').map(([attack,{result}])=>attack+':'+result).join(' ') || 'all refused' : 'NOT TESTABLE '+reason);
  }
  results[place*2+side] = row;
})));
server.close();
console.log(JSON.stringify({version:1, date:new Date().toISOString().slice(0,10), node:process.version, attacks:attacks.map(({id,name})=>({id,name})), results},null,1));
