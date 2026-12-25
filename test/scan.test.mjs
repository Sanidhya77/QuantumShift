import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compare, judge, scan } from '../site/packages.mjs';
import { startedBy } from '../src/program.mjs';

const read = async name => JSON.parse(await readFile(new URL('../research/libraries/'+name,import.meta.url),'utf8'));
const tests = await read('results.json'), releases = await read('releases.json');
const one = (path,text) => scan([{path,text}],tests,releases).found.map(({package:name,version,result})=>[name,version,result]);

test('versions are found in the files of each language', ()=>{
  const bad = 'LOCKS_OUT', good = 'KEEPS_WORKING', unknown = 'UNKNOWN';
  for (const [path,text,expected] of [
    ['package-lock.json','{"lockfileVersion":3,"packages":{"":{"version":"1.0.0"},"node_modules/a/node_modules/node-jose":{"version":"2.2.0"},"node_modules/jose":{"version":"5.9.6"}}}',[['node-jose','2.2.0',bad],['jose','5.9.6',good]]],
    ['package-lock.json','{"dependencies":{"a":{"version":"1.0.0","dependencies":{"node-jose":{"version":"2.2.0"}}}}}',[['node-jose','2.2.0',bad]]],
    ['yarn.lock','# yarn lockfile v1\n\n"node-jose@^2.1.0", node-jose@^2.2.0:\n  version "2.2.0"\n  dependencies:\n    b "1"\n',[['node-jose','2.2.0',bad]]],
    ['yarn.lock','"jose@npm:^5.0.0":\n  version: 5.9.6\n  resolution: "jose@npm:5.9.6"\n',[['jose','5.9.6',good]]],
    ['pnpm-lock.yaml','packages:\n\n  jose@5.9.6:\n    resolution: {}\n\n  /node-jose@2.2.0(x@1):\n    dev: false\n',[['node-jose','2.2.0',bad],['jose','5.9.6',good]]],
    ['bun.lock','{"packages":{"node-jose": ["node-jose@2.2.0", "", {}]}}',[['node-jose','2.2.0',bad]]],
    ['package.json','{"dependencies":{"node-jose":"^2.0.0"}}',[['node-jose',null,unknown]]],
    ['package.json','{"dependencies":{"node-jose":"2.2.0","jose":"5"},"devDependencies":{"jwks-rsa":"workspace:*"}}',[['node-jose','2.2.0',bad],['jwks-rsa',null,unknown],['jose',null,unknown]]],
    ['requirements-dev.txt','Flask==3\nPyJWT[crypto]==2.4.0 ; python_version>"3" # x\njwcrypto>=1.5\n',[['pyjwt','2.4.0',bad],['jwcrypto',null,unknown]]],
    ['requirements.txt','joserfc==1.7.4 \\\n    --hash=sha256:00\n',[['joserfc','1.7.4',bad]]],
    ['uv.lock','version = 1\n\n[[package]]\nname = "Joserfc"\nversion = "1.7.5"\nsource = { registry = "x" }\n',[['joserfc','1.7.5',good]]],
    ['Pipfile.lock','{"default":{"authlib":{"version":"==1.4.0"}}}',[['authlib','1.4.0',bad]]],
    ['pyproject.toml','dependencies = [\n  "pyjwt[crypto]>=2",\n]\n',[['pyjwt',null,unknown]]],
    ['go.mod','module x\nrequire github.com/go-jose/go-jose/v4 v4.1.7\nrequire (\n\tgithub.com/lestrrat-go/jwx/v3 v3.0.1 // indirect\n)\n',[['github.com/go-jose/go-jose/v4','4.1.7',bad],['github.com/lestrrat-go/jwx/v3','3.0.1',bad]]],
    ['pom.xml','<project><properties><jose.version>10.11.1</jose.version></properties><dependencies><!-- <dependency><groupId>io.jsonwebtoken</groupId><artifactId>jjwt-api</artifactId></dependency> --><dependency><groupId>com.nimbusds</groupId><artifactId>nimbus-jose-jwt</artifactId><version>${jose.version}</version></dependency></dependencies></project>',[['com.nimbusds:nimbus-jose-jwt','10.11.1',good]]],
    ['build.gradle.kts','implementation("io.jsonwebtoken:jjwt-api:0.12.6")',[['io.jsonwebtoken:jjwt-api','0.12.6',good]]],
    ['Gemfile.lock','GEM\n  specs:\n    jwt (2.10.3)\n      base64\n    oauth2 (2.0)\n      jwt (>= 1.0)\n',[['jwt','2.10.3',bad]]],
    ['composer.lock','{"packages":[{"name":"firebase/php-jwt","version":"v6.10.2"}]}',[['firebase/php-jwt','6.10.2',good]]],
    ['App.csproj','<PackageReference Include="Microsoft.IdentityModel.JsonWebTokens" Version="8.3.0" />',[['microsoft.identitymodel.jsonwebtokens','8.3.0',good]]],
    ['Cargo.lock','[[package]]\nname = "jsonwebtoken"\nversion = "10.4.0"\n',[['jsonwebtoken','10.4.0',bad]]]
  ]) assert.deepEqual(one(path,text),expected,path);
  assert.deepEqual(one('notes.txt','pyjwt==2.4.0'),[]);
});

test('a version is judged by the tests on both sides of it, and never by a guess', ()=>{
  const j = (library,version,part=0) => { const {result,tested,next} = judge(library,part,version,tests,releases); return [result,tested,next]; };
  assert.deepEqual(j('PyJWT','2.4.0'),['LOCKS_OUT',true,'Update it to 2.5.0 or newer.']);
  assert.deepEqual(j('PyJWT','2.12.0'),['KEEPS_WORKING',false,'']);
  assert.equal(j('PyJWT','1.7.1')[0],'UNKNOWN');
  assert.equal(j('PyJWT','3.0.0')[0],'KEEPS_WORKING');
  assert.equal(j('jwx','3.9.0')[0],'UNKNOWN');
  assert.match(j('node-jose','2.2.0')[2],/Move to jose/);
  // Each major version has its own fix.
  assert.match(j('Auth0 go-jwt-middleware','2.3.1')[2],/2\.3\.2/);
  assert.match(j('Auth0 go-jwt-middleware','3.1.0')[2],/3\.4\.1/);
  assert.deepEqual(j('golang-jwt with keyfunc','3.6.1',1),['DEPENDS_ON_ORDER',true,'Update it to 3.6.2 or newer.']);
  assert.ok(compare('1.10.0','1.9.0')>0 && compare('3.0.0-rc1','3.0.0')<0 && compare('9.48','9.48.0')===0);
});

test('a newer go-jose repairs an older go-oidc beside it', ()=>{
  const mod = jose => one('go.mod','require (\n\tgithub.com/coreos/go-oidc/v3 v3.15.0\n\tgithub.com/go-jose/go-jose/v4 v'+jose+'\n)')[0];
  assert.deepEqual([mod('4.1.7')[2],mod('4.1.9')[2]],['LOCKS_OUT','KEEPS_WORKING']);
});

test('every release test ran, and the page and notes name the right fix', async ()=>{
  const all = Object.values(releases.libraries).flat();
  assert.ok(all.every(({result})=>['KEEPS_WORKING','LOCKS_OUT','DEPENDS_ON_ORDER'].includes(result)));
  const readme = await readFile(new URL('../research/libraries/README.md',import.meta.url),'utf8');
  assert.ok(readme.includes(all.length+' releases'));
  // Both files tested the same release in some places. They must agree.
  for (const {name,now,twoYearsOld} of tests.results) for (const side of [now,twoYearsOld]) for (const row of releases.libraries[name] ?? [])
    if (side.version.split(' with ').at(-1)===row.version) assert.equal(row.result,side.result,name+' '+row.version);
  assert.doesNotMatch(JSON.stringify(releases),/eyJ|'pub'/);
});

const cli = (...args) => new Promise(resolve=>execFile(process.execPath,['cli.mjs','scan',...args],{cwd:fileURLToPath(new URL('..',import.meta.url))},(error,out,err)=>resolve({code:error?.code ?? 0,out,err})));
test('scan reads a folder, skips installed packages and gives a code for scripts', async t=>{
  const folder = await mkdtemp(join(tmpdir(),'qs-scan-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  assert.equal((await cli(folder)).code,1);
  await mkdir(join(folder,'api','node_modules','x'),{recursive:true});
  await writeFile(join(folder,'api','package.json'),'{"dependencies":{"node-jose":"^2"}}');
  await writeFile(join(folder,'api','package-lock.json'),'{"packages":{"node_modules/jose":{"version":"6.3.1"}}}');
  await writeFile(join(folder,'api','node_modules','x','requirements.txt'),'pyjwt==2.4.0');
  const good = await cli(folder);
  assert.equal(good.code,0,good.err);
  assert.match(good.out,/Works\s+jose 6\.3\.1\s+in api\/package-lock\.json/);
  assert.doesNotMatch(good.out,/node-jose|pyjwt/);
  await writeFile(join(folder,'requirements.txt'),'pyjwt==2.4.0');
  await writeFile(join(folder,'composer.lock'),'{');
  const bad = await cli(folder,'--json'), result = JSON.parse(bad.out);
  assert.equal(bad.code,2);
  assert.equal(result.found[0].package,'pyjwt');
  assert.deepEqual(result.unreadable,['composer.lock']);
  assert.equal((await cli(join(folder,'missing'))).code,1);
});

test('printed commands work for a copy that npx downloaded', ()=>{
  assert.equal(startedBy('file:///C:/Users/me/AppData/Local/npm-cache/_npx/1a2b/node_modules/quantumshift/src/program.mjs'),'npx github:Sanidhya77/QuantumShift');
  assert.equal(startedBy('file:///home/me/QuantumShift/src/program.mjs'),'node cli.mjs');
});
