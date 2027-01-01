import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, posix } from 'node:path';

const root = fileURLToPath(new URL('../',import.meta.url));
// The ZIP stores its files without compression or with deflate, so names are read from its central directory.
function names(zip) {
  const end = zip.lastIndexOf(Buffer.from([0x50,0x4b,5,6])), found = [];
  for (let at = zip.readUInt32LE(end+16); zip.readUInt32LE(at)===0x02014b50;) {
    const name = zip.readUInt16LE(at+28), rest = zip.readUInt16LE(at+30)+zip.readUInt16LE(at+32);
    found.push(zip.toString('utf8',at+46,at+46+name));
    at += 46+name+rest;
  }
  return new Set(found);
}

test('the local edition ZIP holds every file that its server and pages need',async ()=>{
  execFileSync(process.execPath,['hosting/build.mjs'],{cwd:root});
  const inside = names(await readFile(root+'tmp/qs-netlify/public/quantumshift-local.zip'));
  assert.ok(inside.has('site/og-image.png'));
  assert.deepEqual(await readFile(root+'tmp/qs-netlify/public/og-image.png'),await readFile(root+'site/og-image.png'));
  const queue = ['src/site.mjs'], seen = new Set();
  const server = await readFile(root+'src/site.mjs','utf8');
  for (const [,path] of server.matchAll(/,'\.\.\/([^']+\.(?:json|mjs))'\]/g)) queue.push(path);
  for (const path of inside) if (path.startsWith('site/') && path.endsWith('.mjs')) queue.push(path);
  while (queue.length) {
    const path = queue.pop();
    if (seen.has(path)) continue;
    seen.add(path);
    assert.ok(inside.has(path),path+' is missing from the ZIP');
    if (!path.endsWith('.mjs')) continue;
    for (const [,to] of (await readFile(root+path,'utf8')).matchAll(/(?:from|import)\s*\(?'(\.[^']+)'/g)) {
      const next = posix.join(dirname(path),to);
      // The server gives decide.mjs to the pages from another folder.
      queue.push(next==='site/decide.mjs' ? 'src/check/decide.mjs' : next);
    }
  }
  assert.ok(seen.size>30);
});

test('the files sent to the host hold every file that the public function needs',async ()=>{
  execFileSync(process.execPath,['hosting/build.mjs'],{cwd:root});
  const staged = root+'tmp/qs-netlify/', queue = ['hosting/functions/demo.mjs'], seen = new Set();
  while (queue.length) {
    const path = queue.pop();
    if (seen.has(path)) continue;
    seen.add(path);
    await access(staged+path);
    if (path.endsWith('.mjs')) for (const [,to] of (await readFile(staged+path,'utf8')).matchAll(/(?:from|import)\s*\(?'(\.[^']+)'/g)) queue.push(posix.join(dirname(path),to));
  }
  assert.ok(seen.has('src/key/examine.mjs') && seen.has('examples/keys/ml-dsa-44.jwk.json'));
});

test('the build accepts what an earlier upload left behind, and nothing else',async t=>{
  const build = ()=>execFileSync(process.execPath,['hosting/build.mjs'],{cwd:root,stdio:'pipe'});
  const folder = root+'tmp/qs-netlify/.netlify/', stray = folder+'stray.txt';
  await mkdir(folder+'functions',{recursive:true});
  // Real leftovers stay as they are.
  for (const name of ['netlify.toml','functions/demo.zip','functions/manifest.json']) await writeFile(folder+name,'left',{flag:'wx'}).catch(error=>{ if (error.code!=='EEXIST') throw error; });
  build();
  t.after(()=>rm(stray,{force:true}));
  await writeFile(stray,'x');
  assert.throws(build,/Unexpected staging entry/);
});
