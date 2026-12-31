// Follow-up questions to run.mjs, asked of single libraries:
//   Does the start time check work once it is switched on? Does joserfc refuse a small key in the login header, and not only a long header?
//   Can this setup catch a real fault? Authlib before 1.6.9 trusted the key in the login when it was called without a key (CVE-2026-27962).
//   node research/library-attacks/follow-up.mjs <folder with the installed libraries> > research/library-attacks/follow-up.json
import { execFile } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { runners } from '../libraries/measure.mjs';

const folder = resolve(process.argv[2] ?? 'tmp/libraries'), now = Math.floor(Date.now()/1000), kid = 'rsa-1';
const make = bits => { const {publicKey,privateKey} = generateKeyPairSync('rsa',{modulusLength:bits}); return {privateKey, jwk:publicKey.export({format:'jwk'})}; };
const rsa = make(2048), small = make(1024);
const server = createServer((_,res)=>res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({keys:[{...rsa.jwk,kid,alg:'RS256',use:'sig'}]}))).listen(0,'127.0.0.1');
await once(server,'listening');
const issuer = 'http://127.0.0.1:'+server.address().port, encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
function login({key=rsa,claims={},header={}}={}) {
  const text = encode({alg:'RS256',kid,typ:'JWT',...header})+'.'+encode({iss:issuer,aud:'my-app',sub:'test-user',iat:now,exp:now+1800,...claims});
  return text+'.'+sign('sha256',Buffer.from(text),key.privateKey).toString('base64url');
}
const good = login(), started = login({claims:{nbf:now-60}}), early = login({claims:{nbf:now+3600}}), ownKey = login({key:small,header:{jwk:small.jwk}});

async function ask(kind,id,edition,token,extra={}) {
  const cwd = join(folder,edition,kind), [command,...rest] = runners[kind].run((...path)=>join(folder,edition,...path));
  const {stdout} = await promisify(execFile)(command,rest,{cwd,timeout:60000,env:{...process.env,...extra,LIBRARY:id,MODULES:cwd,JWKS_URL:issuer+'/keys',ISSUER:issuer,AUDIENCE:'my-app',TOKEN:token}}).catch(error=>({stdout:'BROKEN '+(error.stderr || error.message)}));
  return stdout.trim().split('\n').at(-1).replaceAll(issuer,'').replace(/[\w-]{80,}/g,'…').slice(0,160);
}
const startTime = {}, on = {START_TIME:'1'};
for (const [kind,id] of [['python','jwcrypto'],['php','web-token'],['rust','jsonwebtoken']]) for (const edition of ['now','2024'])
  startTime[id+' '+edition] = {switchedOff:await ask(kind,id,edition,early), switchedOn:await ask(kind,id,edition,early,on), goodLogin:await ask(kind,id,edition,good,on), alreadyStarted:await ask(kind,id,edition,started,on)};
const smallKeyInHeader = {}, authlibWithoutKey = {};
for (const edition of ['now','2024']) {
  smallKeyInHeader['joserfc '+edition] = {named:await ask('python','joserfc',edition,ownKey), bare:await ask('python','joserfc',edition,ownKey,{BARE:'1'}), goodLogin:await ask('python','joserfc',edition,good)};
  authlibWithoutKey[edition] = {calledWithoutKey:await ask('python','authlib',edition,ownKey,{NO_KEY:'1'}), calledWithKeyList:await ask('python','authlib',edition,ownKey)};
}
server.close();
console.log(JSON.stringify({version:1, date:new Date().toISOString().slice(0,10), startTime, smallKeyInHeader, authlibWithoutKey},null,1));
