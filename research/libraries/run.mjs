// Which login libraries still accept a normal RSA login after a quantum-safe key joins the key list?
// Every check is a new process, as an app is after a restart. Install the libraries first, see README.md.
//
//   node research/libraries/run.mjs <folder with the installed libraries> > research/libraries/results.json
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const here = dirname(fileURLToPath(import.meta.url)), folder = resolve(process.argv[2] ?? 'tmp/libraries');
const at = (edition,...path) => join(folder,edition,...path);
const runners = {
  node:{language:'JavaScript', run:()=>[process.execPath,join(here,'node/check.mjs')]},
  python:{language:'Python', run:edition=>[at(edition,'python/bin/python'),join(here,'python/check.py')]},
  go:{language:'Go', run:edition=>[at(edition,'go/check')]},
  java:{language:'Java', run:edition=>['java','-cp',at(edition,'java/target/classes')+':'+at(edition,'java/lib/*'),'Check']},
  ruby:{language:'Ruby', run:()=>['bundle','exec','ruby',join(here,'ruby/check.rb')]},
  php:{language:'PHP', run:()=>['php',join(here,'php/check.php')]},
  dotnet:{language:'C#', run:edition=>['dotnet',at(edition,'dotnet/out/check.dll')]},
  rust:{language:'Rust', run:edition=>[at(edition,'rust/target/release/check')]}
};
// The versions are set in install.sh: the newest on 25 December 2026, and the newest two years earlier.
const libraries = [
  ['node','jose','jose','6.3.1','5.9.6'], ['node','jwks-rsa','jsonwebtoken with jwks-rsa','9.0.3 with 4.1.0','9.0.2 with 3.1.0'], ['node','express-oauth2-jwt-bearer','express-oauth2-jwt-bearer','1.11.0','1.6.0'],
  ['node','get-jwks','fast-jwt with get-jwks','6.3.8 with 11.0.3','5.0.2 with 11.0.0'], ['node','aws-jwt-verify','aws-jwt-verify','5.2.1','4.0.1'], ['node','node-jose','node-jose','2.2.0','2.2.0'],
  ['python','pyjwt','PyJWT','2.15.1','2.10.1'], ['python','python-jose','python-jose','3.5.0','3.3.0'], ['python','authlib','Authlib, its authlib.jose module','1.10.0','1.4.0'],
  ['python','joserfc','joserfc','1.8.0','1.0.1'], ['python','jwcrypto','jwcrypto','1.6.4','1.5.6'],
  ['go','go-jose','go-jose','4.1.9','4.0.4'], ['go','go-oidc','go-oidc','3.22.0','3.11.0'], ['go','golang-jwt','golang-jwt with keyfunc','5.4.0 with 3.9.2','5.2.1 with 3.3.5'],
  ['go','jwx','jwx','3.5.2','2.1.3'], ['go','go-jwt-middleware','Auth0 go-jwt-middleware','3.4.1','2.2.2'],
  ['java','nimbus-jose-jwt','Nimbus JOSE+JWT','10.11.1','9.48'], ['java','spring-security','Spring Security','7.2.1','6.4.2'], ['java','jose4j','jose4j','0.9.7','0.9.6'],
  ['java','auth0-java','Auth0 java-jwt with jwks-rsa','4.6.2 with 0.24.3','4.4.0 with 0.22.1'], ['java','jjwt','JJWT','0.13.0','0.12.6'],
  ['ruby','ruby-jwt','ruby-jwt','3.5.0','2.9.3'], ['ruby','json-jwt','json-jwt','1.17.2','1.16.7'],
  ['php','php-jwt','Firebase PHP-JWT','7.3.1','6.10.2'], ['php','web-token','web-token JWT','4.4.0','4.0.1'],
  ['dotnet','identitymodel','Microsoft IdentityModel','8.26.0','8.3.0'], ['rust','jsonwebtoken','jsonwebtoken','12.0.0','9.3.0']
];

async function keys() {
  const make = async (alg,kid) => { const pair = await generateKeyPair(alg); return {...pair, alg, kid, jwk:{...await exportJWK(pair.publicKey), kid, alg, use:'sig'}}; };
  return {rsa:await make('RS256','rsa-1'), other:await make('RS256','rsa-1'), quantum:await make('ML-DSA-44','pq-1')};
}

async function main() {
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
    const [command,...rest] = runners[kind].run(edition), cwd = at(edition,kind);
    const check = async (list,key) => {
      const issuer = origin+'/'+list, env = {...process.env, ...extra, LIBRARY:id, MODULES:cwd, JWKS_URL:issuer+'/keys', ISSUER:issuer, AUDIENCE:audience, TOKEN:await login(key,issuer)};
      const {stdout} = await promisify(execFile)(command,rest,{env, cwd, timeout:60000}).catch(error=>({stdout:'BROKEN '+(error.stderr || error.message)}));
      const text = stdout.trim().split('\n').at(-1);
      return {accepted:text==='ACCEPTED', broken:!/^(ACCEPTED$|REFUSED )/.test(text), reason:text==='ACCEPTED' ? null : text.replace(/^(REFUSED|BROKEN) /,'').replaceAll(origin,'').slice(0,200)};
    };
    // Without a login that works before the change and a fake that never works, the other answers mean nothing.
    const before = await check('before',rsa), fake = await check('last',other), last = await check('last',rsa), first = await check('first',rsa);
    const valid = before.accepted && !fake.accepted && ![before,fake,last,first].some(({broken})=>broken);
    const result = !valid ? 'NOT_PROVEN' : last.accepted && first.accepted ? 'KEEPS_WORKING' : last.accepted || first.accepted ? 'DEPENDS_ON_ORDER' : 'LOCKS_OUT';
    return {version, result, newKeyLast:last.accepted, newKeyFirst:first.accepted, reason:valid ? last.reason ?? first.reason : before.reason ?? fake.reason ?? 'a fake login was accepted'};
  }
  const only = process.env.ONLY?.split(','), results = [];
  for (const [kind,id,name,now,old] of libraries) {
    if (only && !only.includes(id)) continue;
    const row = {name, language:runners[kind].language, now:await test(kind,id,'now',now), twoYearsOld:await test(kind,id,'2024',old)};
    results.push(row);
    for (const side of [row.now,row.twoYearsOld]) console.error(side.result.padEnd(17), row.language.padEnd(11), name, side.version, side.reason ?? '');
  }
  const lenient = only && !only.includes('jwx') ? null : await test('go','jwx','now','3.5.2',{LENIENT:'1'});
  if (lenient) console.error(lenient.result.padEnd(17),'Go          jwx with WithStrictKeySetParsing(false)');
  server.close();
  console.log(JSON.stringify({version:1, date:new Date().toISOString().slice(0,10), newKey:'ML-DSA-44, kty AKP', login:'RS256', versions:{now:'newest on 2026-12-25', twoYearsOld:'newest on 2024-12-24'}, results, jwxWithStrictKeySetParsingOff:lenient},null,1));
}
await main();
