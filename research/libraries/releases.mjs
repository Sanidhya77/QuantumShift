// Eight libraries refused the login in December 2024 and keep working today. Which release fixed each one?
// PyJWT kept working in both, but two older releases are known to break, so its older releases are tested too.
// Installs and tests every release in between. Needs Python, Go, Ruby with Bundler, and Rust.
//
//   node research/libraries/releases.mjs tmp/releases > research/libraries/releases.json
import { execFile } from 'node:child_process';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { open } from './measure.mjs';

const here = dirname(fileURLToPath(import.meta.url)), folder = resolve(process.argv[2] ?? 'tmp/releases');
const run = (cwd,command,...args) => promisify(execFile)(command,args,{cwd,timeout:600000,maxBuffer:1e8});
const text = async url => { const answer = await fetch(url); if (!answer.ok) throw Error(url+' '+answer.status); return answer.text(); };
const final = version => /^\d+(\.\d+)*$/.test(version);
export const compare = (a,b) => { const [x,y] = [a,b].map(v=>v.split('.').map(Number)); for (let i=0;i<Math.max(x.length,y.length);i++) if ((x[i]??0)!==(y[i]??0)) return (x[i]??0)-(y[i]??0); return 0; };

const pypi = name => async () => Object.entries(JSON.parse(await text('https://pypi.org/pypi/'+name+'/json')).releases).filter(([,files])=>files.some(file=>!file.yanked)).map(([version])=>version);
const goList = (...modules) => async () => (await Promise.all(modules.map(module=>text('https://proxy.golang.org/'+module.replace(/[A-Z]/g,letter=>'!'+letter.toLowerCase())+'/@v/list')))).join('\n').split('\n').map(version=>version.replace(/^v/,''));
const python = name => async (to,version) => { await run(to,'python3','-m','venv','python'); await run(to,'python/bin/pip','install','-q','--disable-pip-version-check',name+'=='+version); };
// Only this library, with the versions of other modules that it asks for itself. That is what a new project gets.
const go = (id,module,...others) => async (to,version) => {
  const major = version.split('.')[0], at = join(to,'go');
  await mkdir(at);
  await copyFile(join(here,'go/main.go'),join(at,'main.go'));
  await copyFile(join(here,'go',id==='go-jwt-middleware' ? major==='2' ? '2024' : 'now' : '',id+'.go'),join(at,'library.go'));
  await run(at,'go','mod','init','check');
  await run(at,'go','get',module(major)+'@v'+version,...others);
  await run(at,'go','mod','tidy');
  await run(at,'go','build','-o','check','.');
};
const libraries = [
  {name:'PyJWT', kind:'python', id:'pyjwt', from:'2.0.0', to:'2.10.1', list:pypi('PyJWT'), install:python('pyjwt[crypto]')},
  {name:'joserfc', kind:'python', id:'joserfc', from:'1.0.1', to:'1.8.0', list:pypi('joserfc'), install:python('joserfc')},
  {name:'jwcrypto', kind:'python', id:'jwcrypto', from:'1.5.6', to:'1.6.4', list:pypi('jwcrypto'), install:python('jwcrypto')},
  {name:'go-jose', kind:'go', id:'go-jose', from:'4.0.4', to:'4.1.9', list:goList('github.com/go-jose/go-jose/v4'), install:go('go-jose',()=>'github.com/go-jose/go-jose/v4')},
  {name:'go-oidc', kind:'go', id:'go-oidc', from:'3.11.0', to:'3.22.0', list:goList('github.com/coreos/go-oidc/v3'), install:go('go-oidc',()=>'github.com/coreos/go-oidc/v3')},
  {name:'golang-jwt with keyfunc', kind:'go', id:'golang-jwt', from:'3.3.5', to:'3.9.2', list:goList('github.com/MicahParks/keyfunc/v3'), install:go('golang-jwt',()=>'github.com/MicahParks/keyfunc/v3')},
  {name:'Auth0 go-jwt-middleware', kind:'go', id:'go-jwt-middleware', from:'2.2.2', to:'3.4.1', list:goList('github.com/auth0/go-jwt-middleware/v2','github.com/auth0/go-jwt-middleware/v3'), install:go('go-jwt-middleware',major=>'github.com/auth0/go-jwt-middleware/v'+major)},
  {name:'ruby-jwt', kind:'ruby', id:'ruby-jwt', from:'2.9.3', to:'3.5.0', list:async()=>JSON.parse(await text('https://rubygems.org/api/v1/versions/jwt.json')).map(({number})=>number),
    install:async (to,version)=>{ const at = join(to,'ruby'); await mkdir(at); await writeFile(join(at,'Gemfile'),'source "https://rubygems.org"\ngem "jwt", "'+version+'"\n'); await run(at,'bundle','config','set','--local','path','vendor'); await run(at,'bundle','install','--quiet'); }},
  {name:'jsonwebtoken', kind:'rust', id:'jsonwebtoken', from:'9.3.0', to:'12.0.0', list:async()=>(await text('https://index.crates.io/js/on/jsonwebtoken')).trim().split('\n').map(line=>JSON.parse(line)).filter(({yanked})=>!yanked).map(({vers})=>vers),
    install:async (to,version)=>{ const at = join(to,'rust'); await mkdir(join(at,'src'),{recursive:true}); await copyFile(join(here,'rust/src/main.rs'),join(at,'src/main.rs'));
      await writeFile(join(at,'Cargo.toml'),'[package]\nname = "check"\nversion = "0.0.0"\nedition = "2021"\n\n[dependencies]\njsonwebtoken = { version = "='+version+'"'+(Number(version.split('.')[0])>=10 ? ', features = ["aws_lc_rs"]' : '')+' }\nserde_json = "1"\n');
      await run(at,'cargo','build','--quiet','--release'); }}
];

const lab = await open(folder), only = process.env.ONLY?.split(','), jobs = [], found = {};
for (const library of libraries) {
  if (only && !only.includes(library.id)) continue;
  const versions = [...new Set((await library.list()).filter(final))].filter(version=>compare(version,library.from)>=0 && compare(version,library.to)<=0).sort(compare);
  found[library.name] = [];
  for (const version of versions) jobs.push(async()=>{
    const edition = library.id+'-'+version, to = join(folder,edition);
    let result;
    try {
      await mkdir(to,{recursive:true});
      await library.install(to,version);
      result = await lab.test(library.kind,library.id,edition,version);
    } catch (error) { result = {version, result:'NOT_INSTALLED', newKeyLast:null, newKeyFirst:null, reason:String(error.stderr || error.message).trim().split('\n').at(-1).slice(0,200)}; }
    found[library.name].push(result);
    console.error(result.result.padEnd(17),library.name,version,result.reason ?? '');
  });
}
await Promise.all(Array.from({length:Math.min(4,availableParallelism())},async()=>{ while (jobs.length) await jobs.shift()(); }));
lab.close();
for (const list of Object.values(found)) list.sort((a,b)=>compare(a.version,b.version));
console.log(JSON.stringify({version:1, date:new Date().toISOString().slice(0,10), newKey:'ML-DSA-44, kty AKP', login:'RS256', libraries:found},null,1));
