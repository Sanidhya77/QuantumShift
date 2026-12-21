import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { portable } from '../src/portable/package.mjs';
import { zip } from '../src/portable/zip.mjs';
import { readData } from '../src/contract.mjs';
import { verify } from '../src/review.mjs';

const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url));
async function folder(t){
  const path=await mkdtemp(join(tmpdir(),'QuantumShift isolated '));
  t.after(()=>rm(path,{recursive:true,force:true}));
  return path;
}

async function unpack(t,archive){
  const dir=await folder(t);
  const windows=process.platform==='win32';
  const result=spawnSync(windows?'tar':'unzip',windows?['-xf',archive]:['-q',archive],{cwd:dir,encoding:'utf8'});
  assert.equal(result.status,0,result.error?.message??result.stderr);
  return dir;
}

function node(cwd,args,exit,plan){
  const env={...process.env};
  for(const key of ['NODE_PATH','NODE_OPTIONS','NODE_TEST_CONTEXT','QS_PLAN']) delete env[key];
  if(plan) env.QS_PLAN=plan;
  const run=spawnSync(process.execPath,['--no-global-search-paths',...args],{cwd,env,timeout:90000,encoding:'utf8'});
  assert.equal(run.status,exit,run.error?.message??run.stdout+run.stderr);
  return run.stdout+run.stderr;
}

for(const [scenario,reason] of [['rollback','ERR_JWKS_NO_MATCHING_KEY'],['retirement','ERR_JOSE_ALG_NOT_ALLOWED']]){
  test(scenario+' ZIP reproduces both IDs and fails only the blocked plan outside the checkout',async t=>{
    const cwd=await folder(t);
    node(cwd,[cli,'demo',scenario],0);
    const [folderName]=await readdir(join(cwd,'out'));
    const report=join(cwd,'out',folderName);
    const {original,advice}=await readDataLarge(join(report,'evidence.json'));
    const dir=await unpack(t,join(report,'regression.zip'));
    const manifest=await readDataLarge(join(dir,'manifest.json'));
    assert.ok(manifest.files['src/policy.mjs']);
    assert.deepEqual(manifest.reviews.map(r=>r.id),[original.id,advice.candidate.id]);
    assert.deepEqual(await readData(join(dir,'contract.json')),original.rules);
    assert.deepEqual((await readdir(join(dir,'node_modules'))).sort(),['jose','zod']);
    for(const name of ['jose/LICENSE.md','zod/LICENSE'])
      assert.match(await readFile(join(dir,'node_modules',name),'utf8'),/MIT/);
    for(const name of ['manifest.json','contract.json','submitted.json','retested.json','README.md']){
      const data=await readFile(join(dir,name),'utf8');
      assert.doesNotMatch(data,/eyJ[A-Za-z0-9_-]{12}|PRIVATE KEY|Bearer |demo-student|[A-Z]:\\\\Users|\/home\//);
    }
    const replay=node(cwd,[join(dir,'replay.mjs'),'--compare'],0);
    assert.ok(replay.includes('BLOCKED · '+original.id));
    assert.ok(replay.includes('READY · '+advice.candidate.id));
    const testArgs=['--test','regression.test.mjs'];
    const failed=node(dir,testArgs,1);
    assert.ok(failed.includes(reason),failed);
    assert.match(node(dir,testArgs,0,'retested.json'),/selected migration plan satisfies/);
    await writeFile(join(dir,'contract.json'),'{}');
    assert.match(node(dir,['replay.mjs'],1),/Changed package file: contract.json/);
  });
}

async function readDataLarge(path){
  return JSON.parse(await readFile(path,'utf8'));
}

test('incomplete exports omit the retest, preserve exit 3 and reject invented expectations',async t=>{
  const owner=await readData(new URL('../examples/campus.json',import.meta.url));
  const original=await verify({...owner,resolverSeconds:null},{version:1,rollbackAt:75});
  const archive=join(await folder(t),'regression.zip');
  const bytes=await portable({original});
  assert.ok(bytes.equals(await portable({original})));
  await writeFile(archive,bytes);
  const dir=await unpack(t,archive);
  assert.ok(!(await readdir(dir)).includes('retested.json'));
  assert.match(node(dir,['replay.mjs'],3),/INCOMPLETE/);
  await writeFile(join(dir,'other.json'),'{"version":1,"rollbackAt":93,"expected":"accepted"}');
  assert.match(node(dir,['replay.mjs','other.json'],1),/Invalid plan/);
  await writeFile(join(dir,'node_modules','jose','dist','webapi','index.js'),'throw Error("should never run")');
  assert.match(node(dir,['replay.mjs'],1),/Changed package file: node_modules\/jose/);
});

test('archive filenames and owner rules stay constrained',async ()=>{
  for(const name of ['../secret','/absolute','a//b','path\\file','a/./file','C:/file'])
    assert.throws(()=>zip(new Map([[name,Buffer.alloc(0)]])),/archive path/);
  await assert.rejects(portable({original:{rules:{a:1}},advice:{candidate:{rules:{a:2}}}}),/requirements differ/);
});
