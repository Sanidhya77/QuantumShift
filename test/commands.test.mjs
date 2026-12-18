import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { suggest } from '../src/suggest.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
async function work(t) {
  const dir=await mkdtemp(join(tmpdir(),'qs-review-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return dir;
}
function run(dir,...args) {
  return spawnSync(process.execPath,[join(root,'cli.mjs'),...args],{cwd:dir,encoding:'utf8',timeout:45000});
}

test('demo keeps submitted and proposed decisions separate and exports a repeatable test', async t=>{
  const cwd=await work(t);
  const demo=run(cwd,'demo','rollback');
  assert.equal(demo.status,0,demo.stderr);
  const folders=await readdir(join(cwd,'out'));
  assert.equal(folders.length,1);
  const folder=join(cwd,'out',folders[0]);
  const json=await readFile(join(folder,'evidence.json'),'utf8');
  const {original,advice:{candidate}}=JSON.parse(json);
  assert.equal(original.verdict,'BLOCKED');
  assert.equal(candidate.verdict,'READY');
  assert.deepEqual(candidate.rules,original.rules);
  assert.equal(candidate.change.rollbackAt,93);
  assert.notEqual(original.id,candidate.id);
  assert.equal((await suggest(candidate)).candidate,undefined);
  const html=await readFile(join(folder,'index.html'),'utf8');
  assert.match(html,/READY FOR REVIEW/);
  assert.match(html,/BLOCKED/);
  assert.doesNotMatch(html+json,/eyJ[A-Za-z0-9_-]{15}|PRIVATE KEY|Bearer /);
  // A nested Node test runner otherwise skips discovery in the child process.
  const env={...process.env};
  delete env.NODE_TEST_CONTEXT;
  for(const [name,status] of [['rollback',1],['ready',0]]) {
    const r=spawnSync(process.execPath,['--test',join(folder,'regression.test.mjs')],{
      cwd:root,env:{...env,QS_PLAN:'examples/'+name+'.json'},encoding:'utf8',timeout:45000});
    assert.equal(r.status,status,r.stdout+r.stderr);
    assert.match(r.stdout,/required logins survive rollback/);
    if(status) assert.match(r.stdout,/ERR_JWKS_NO_MATCHING_KEY/);
  }
});

test('review IDs bind inputs, JSON is read-only and missing or late evidence cannot pass',async t=>{
  const cwd=await work(t);
  const rules=JSON.parse(await readFile(join(root,'examples/campus.json'),'utf8'));
  const options=['--plan',join(root,'examples/rollback.json'),'--contract','owner.json','--json'];
  const save=patch=>writeFile(join(cwd,'owner.json'),JSON.stringify({...rules,...patch}));
  await save({cooldownSeconds:null});
  const incomplete=run(cwd,'verify',...options);
  assert.equal(incomplete.status,3);
  assert.equal(JSON.parse(incomplete.stdout).original.verdict,'INCOMPLETE');
  await save({lastAllowedRollback:75});
  const blocked=run(cwd,'verify',...options);
  assert.equal(blocked.status,2);
  const {original}=JSON.parse(blocked.stdout);
  const review=run(cwd,'suggest','--review',original.id,...options);
  assert.equal(review.status,2,review.stderr);
  assert.equal(JSON.parse(review.stdout).advice.candidate,undefined);
  await save({lastAllowedRollback:76});
  const stale=run(cwd,'suggest','--review',original.id,...options);
  assert.equal(stale.status,1);
  assert.match(stale.stderr,/Review ID mismatch/);
  assert.deepEqual(await readdir(cwd),['owner.json']);
});
