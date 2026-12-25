// Tests one installed release of one library. Shared by run.mjs and releases.mjs.
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const here = dirname(fileURLToPath(import.meta.url));
export const runners = {
  node:{language:'JavaScript', run:()=>[process.execPath,join(here,'node/check.mjs')]},
  python:{language:'Python', run:at=>[at('python/bin/python'),join(here,'python/check.py')]},
  go:{language:'Go', run:at=>[at('go/check')]},
  java:{language:'Java', run:at=>['java','-cp',at('java/target/classes')+':'+at('java/lib/*'),'Check']},
  ruby:{language:'Ruby', run:()=>['bundle','exec','ruby',join(here,'ruby/check.rb')]},
  php:{language:'PHP', run:()=>['php',join(here,'php/check.php')]},
  dotnet:{language:'C#', run:at=>['dotnet',at('dotnet/out/check.dll')]},
  rust:{language:'Rust', run:at=>[at('rust/target/release/check')]}
};

async function keys() {
  const make = async (alg,kid) => { const pair = await generateKeyPair(alg); return {...pair, alg, kid, jwk:{...await exportJWK(pair.publicKey), kid, alg, use:'sig'}}; };
  return {rsa:await make('RS256','rsa-1'), other:await make('RS256','rsa-1'), quantum:await make('ML-DSA-44','pq-1')};
}

// at() gives a path inside the folder where a release is installed.
export async function open(folder) {
  const at = (edition,...path) => join(folder,edition,...path);
  const {rsa,other,quantum} = await keys(), audience = 'my-app';
  const lists = {before:[rsa], last:[rsa,quantum], first:[quantum,rsa]};
  const server = createServer((req,res)=>{
    const list = lists[req.url.split('/')[1]];
    res.writeHead(list ? 200 : 404,{'Content-Type':'application/json'}).end(JSON.stringify({keys:(list ?? []).map(({jwk})=>jwk)}));
  }).listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin = 'http://127.0.0.1:'+server.address().port;
  const login = (key,issuer) => new SignJWT({}).setProtectedHeader({alg:key.alg,kid:key.kid,typ:'JWT'}).setIssuer(issuer).setAudience(audience).setSubject('test-user').setIssuedAt().setExpirationTime('30m').sign(key.privateKey);
  async function test(kind, id, edition, version, extra={}) {
    const [command,...rest] = runners[kind].run((...path)=>at(edition,...path)), cwd = at(edition,kind);
    const check = async (list,key) => {
      const issuer = origin+'/'+list, env = {...process.env, ...extra, LIBRARY:id, MODULES:cwd, JWKS_URL:issuer+'/keys', ISSUER:issuer, AUDIENCE:audience, TOKEN:await login(key,issuer)};
      const {stdout} = await promisify(execFile)(command,rest,{env, cwd, timeout:60000}).catch(error=>({stdout:'BROKEN '+(error.stderr || error.message)}));
      const text = stdout.trim().split('\n').at(-1);
      return {accepted:text==='ACCEPTED', broken:!/^(ACCEPTED$|REFUSED )/.test(text), reason:text==='ACCEPTED' ? null : text.replace(/^(REFUSED|BROKEN) /,'').replaceAll(origin,'').replace(/, 'pub'.*| \{"keys".*/,'').slice(0,200)};
    };
    // Without a login that works before the change and a fake that never works, the other answers mean nothing.
    const before = await check('before',rsa), fake = await check('last',other), last = await check('last',rsa), first = await check('first',rsa);
    const valid = before.accepted && !fake.accepted && ![before,fake,last,first].some(({broken})=>broken);
    const result = !valid ? 'NOT_PROVEN' : last.accepted && first.accepted ? 'KEEPS_WORKING' : last.accepted || first.accepted ? 'DEPENDS_ON_ORDER' : 'LOCKS_OUT';
    return {version, result, newKeyLast:last.accepted, newKeyFirst:first.accepted, reason:valid ? last.reason ?? first.reason : before.reason ?? fake.reason ?? 'a fake login was accepted'};
  }
  return {test, close:()=>server.close()};
}
