// Stage a small, explicit source tree. Never deploy the working directory.
import { lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zip } from '../src/portable/zip.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const read = file=>readFile(join(root,file));
const output = resolve(root,'tmp/qs-netlify');
const staged = new Map();
const archive = new Map();
const modules = 'app dom store motion scenes keys home libraries library-help story iso gl blocks film squares pictures check fix switch key docs plan trial packages'.split(' ').map(x=>x+'.mjs');
const site = ['index.html','style.css','mark.svg','og-image.png','archivo.woff2','jetbrains-mono.woff2','Archivo-LICENSE.txt',
  'JetBrains-Mono-LICENSE.txt','octicons-license.txt',...modules];
const shared = ['package.json','package-lock.json','LICENSE','NOTICE',
  ...['decide','attacks','advice','issuer','report','run','target','unknown'].map(name=>'src/check/'+name+'.mjs'),
  ...['both','keeps-old','serve','strict','easy-to-fool'].map(name=>'examples/apps/'+name+'.mjs'),
  ...['examine','factor','known'].map(name=>'src/key/'+name+'.mjs'),
  'examples/keys/weak-close-primes.jwks.json','examples/keys/ml-dsa-44.jwk.json',
  'src/plan/rehearsal.mjs','src/plan/model.mjs','site/plan.mjs'];
for (const path of shared) {
  staged.set(path,await read(path));
  archive.set(path,staged.get(path));
}
for (const path of ['src/site.mjs','src/local-http.mjs','research/libraries/results.json','research/libraries/releases.json',
  ...site.map(file=>'site/'+file)]) archive.set(path,await read(path));

archive.set('START-HERE.txt',Buffer.from(
  'QuantumShift local web edition\n\nExtract the entire ZIP. Install Node.js 24.13.0 or later.\n'+
  'Open a terminal in the extracted folder and run:\n\n  npm ci --ignore-scripts\n  npm start\n\n'+
  'Open the printed loopback address. Use a test copy and synthetic details only.\n'+
  'This package contains the web app. For the full CLI and research see https://github.com/Sanidhya77/QuantumShift\n'));
const pkg = JSON.parse(archive.get('package.json'));
delete pkg.bin;
pkg.scripts = {start:pkg.scripts.start};
archive.set('package.json',Buffer.from(JSON.stringify(pkg,null,2)));

for (const path of site) staged.set('public/'+path,archive.get('site/'+path));
for (const [file,source] of [['decide.mjs','src/check/decide.mjs'],['libraries.json','research/libraries/results.json'],
  ['releases.json','research/libraries/releases.json'],['LICENSE','LICENSE'],['NOTICE','NOTICE']])
  staged.set('public/'+file,archive.get(source));
staged.set('public/quantumshift-local.zip',zip(archive));
staged.set('hosting/functions/demo.mjs',await read('hosting/functions/demo.mjs'));
staged.set('netlify.toml',await read('hosting/netlify.toml'));
staged.set('public/style.css',Buffer.concat([staged.get('public/style.css'),Buffer.from('\n'),await read('hosting/panel.css')]));

let html = staged.get('public/index.html').toString();
const insert = (old,value)=>{
  if (!html.includes(old)) throw Error('Missing site anchor: '+old);
  html = html.replaceAll(old,value);
};
const form = html.match(/<form [^>]*id="connect"[^>]*>[\s\S]*?<\/form>/)?.[0];
if (!form) throw Error('Local form missing');
insert(form,(await read('hosting/panel.html')).toString());
insert('<html lang="en">','<html lang="en" data-hosted>');
insert('Every script on this page comes from your own computer.','Enable it to try the hosted sample.');
insert('QuantumShift tests your own app on your computer. It shows what would fail, how to fix it, and when it is safe to switch.',
  'Run live login checks on a sample app, see what fails, and test the switch. Download QuantumShift to check a private app locally.');
insert('Check my app','Try the live demo');
insert('See what can go wrong</a>','See what can go wrong</a><a class="button" href="/quantumshift-local.zip" download>Download for local use</a>');
insert('Check your app</h1>','Test a sample app</h1>');
insert('Paste the public half of the key that signs your logins. QuantumShift tries to break it, and tells you whether it is quantum-safe. It never needs your private key.',
  'Break a sample key and watch a forged admin login appear. To attack your own key, download the local edition — it never leaves your computer.');
insert('Test copy on this computer','Hosted demo');
insert('Use a test copy that runs on this computer. Never point this at your live app.','See what happens to existing logins when an ML-DSA-44 key joins the list. No account or private app details needed.');
insert('What it touches, and what it leaves alone','What the local edition touches');
insert('Six test logins','Six login checks');
insert('Every request sent to your test copy','Every request sent to the sample app');
insert('https://github.com/Sanidhya77" target="_blank" rel="noopener" aria-label="Sanidhya77 on GitHub','https://github.com/Sanidhya77/QuantumShift" target="_blank" rel="noopener" aria-label="QuantumShift on GitHub');
if (html.includes('id="url"') || html.includes('id="claims"')) throw Error('Private inputs in public page');
staged.set('public/index.html',Buffer.from(html));

await mkdir(output,{recursive:true});
if (!(await lstat(output)).isDirectory()) throw Error('Expected a staging directory');
const leftovers = new Set(['.netlify/netlify.toml','.netlify/functions/demo.zip','.netlify/functions/manifest.json']);
for (const file of await readdir(output,{recursive:true,withFileTypes:true})) {
  const key = relative(output,join(file.parentPath,file.name)).split(sep).join('/');
  // The Netlify uploader leaves its own copy of the settings and the packed function, and writes them again each time.
  if (file.isFile() && leftovers.has(key)) continue;
  // It also keeps this project reference.
  if (file.isFile() && key==='.netlify/state.json') {
    const state = JSON.parse(await readFile(join(output,key),'utf8'));
    if (Object.keys(state).length===1 && /^[a-f0-9-]{36}$/.test(state.siteId)) continue;
  }
  if (file.isSymbolicLink() || (!file.isDirectory() && !staged.has(key))) throw Error('Unexpected staging entry: '+key);
}
for (const [name,bytes] of staged) {
  const path = join(output,name);
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path,bytes);
}
console.log('Prepared '+staged.size+' deployment files and a '+archive.size+'-file local edition in tmp/qs-netlify.');
