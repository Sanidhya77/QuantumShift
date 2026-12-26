// Run from the project root after prepare.mjs. No signed input is passed on a command line or written to disk.
import { execFile, execFileSync } from 'node:child_process';
import { generateKeyPairSync, webcrypto } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { SignJWT } from 'jose';
import { compare, editions, labels, orders, recount, sample, versions } from './score.mjs';

const python = process.env.PYTHON || 'python';
const local = path=>fileURLToPath(new URL(path,import.meta.url));
const pythonVersion = execFileSync(python,['-I','-S','-c','import platform;print(platform.python_version())'],{encoding:'utf8'}).trim();

function worker(year,input) {
  const isPython = ['PyJWT','python-jose','jwcrypto'].includes(input.reader);
  const args = isPython ? ['-I','-S','-B',local('reader.py')] : [local('reader.mjs')];
  const cwd = local('../../../tmp/validation-18/'+year+'/');
  return new Promise(resolve=>{
    const child = execFile(isPython ? python : process.execPath,args,
      {cwd,windowsHide:true,timeout:20000,maxBuffer:8192},(err,out)=>{
        // Never propagate a library's free-form text or exception to the evidence.
        const label = out?.trim();
        resolve(!err && labels.includes(label) ? label : 'inconclusive');
      });
    child.stdin?.on('error',()=>resolve('inconclusive'));
    child.stdin?.end(JSON.stringify(input));
  });
}

async function measure(year) {
  const pins = versions(year);
  const rsa = ()=>generateKeyPairSync('rsa',{modulusLength:2048});
  const trusted = rsa(), other = rsa();
  const kid = 'existing';
  const {n,e} = trusted.publicKey.export({format:'jwk'});
  const old = {kty:'RSA',kid,alg:'RS256',use:'sig',n,e};
  const pq = await webcrypto.subtle.generateKey('ML-DSA-44',false,['sign','verify']);
  const {kty,alg,pub} = await webcrypto.subtle.exportKey('jwk',pq.publicKey);
  if (kty!=='AKP' || alg!=='ML-DSA-44' || Buffer.from(pub,'base64url').length!==1312) throw Error('Unexpected fixture format');
  const added = {kty,alg,pub,kid:'added',use:'sig'};
  const lists = {rsaOnly:[old],newKeyLast:[old,added],newKeyFirst:[added,old]};
  let active, fetched;
  const server = createServer((req,res)=>{
    if (req.method!=='GET' || req.url!=='/keys' || !active) return res.writeHead(404).end();
    fetched = true;
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({keys:lists[active]}));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    const issuer = 'http://127.0.0.1:'+server.address().port, audience = 'repeat-client';
    const now = Math.floor(Date.now()/1000);
    const issue = key=>new SignJWT({iss:issuer,aud:audience,sub:'repeat-user',iat:now,exp:now+1800})
      .setProtectedHeader({typ:'JWT',alg:'RS256',kid}).sign(key.privateKey);
    const inputs = {valid:await issue(trusted),comparison:await issue(other)};
    const rows = [];
    for (const [reader] of sample) {
      const cases = {}, version = pins[reader];
      for (const order of orders) {
        cases[order] = {};
        for (const [kind,token] of Object.entries(inputs)) {
          active = order;
          fetched = false;
          const result = await worker(year,{reader,version,url:issuer+'/keys',issuer,audience,token});
          cases[order][kind] = fetched ? result : 'inconclusive';
          active = null;
        }
      }
      rows.push({reader,year,version,cases});
      console.error(year,reader,version,...orders.map(k=>cases[k].valid+'/'+cases[k].comparison));
    }
    return rows;
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

const observations = [];
for (const year of Object.keys(editions)) observations.push(...await measure(year));
// Read the comparison data only after all the child processes exit.
const {results} = JSON.parse(await readFile(local('../results.json'),'utf8'));
const archivedCounts = Object.fromEntries(Object.entries(editions).map(([year,side])=>[year,recount(results,side)]));
const {summary,rows} = compare(observations,results);
console.log(JSON.stringify({schema:1,node:process.version,python:pythonVersion,platform:process.platform,arch:process.arch,
  archivedCounts,summary,rows},null,2));
if (summary.inconclusive || summary.disagreements) process.exitCode = 1;
