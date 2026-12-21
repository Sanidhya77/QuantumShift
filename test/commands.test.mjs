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
  assert.deepEqual(original.policy,{passed:6,required:6});
  assert.deepEqual(candidate.policy,original.policy);
  assert.match(demo.stdout,/6\/6 policy controls passed/);
  assert.equal(original.verdict,'BLOCKED');
  assert.equal(candidate.verdict,'READY');
  assert.deepEqual(candidate.rules,original.rules);
  assert.equal(candidate.change.rollbackAt,91);
  assert.deepEqual(JSON.parse(await readFile(join(folder,'retested.json'),'utf8')),candidate.change);
  const brief=await readFile(join(folder,'review-brief.md'),'utf8');
  assert.equal(brief,JSON.parse(json).brief);
  assert.ok(brief.includes(original.id) && brief.includes(candidate.id));
  assert.match(brief,/Limiting consumer · row 540/);
  assert.match(brief,/\+ rollbackAt = 91/);
  assert.notEqual(original.id,candidate.id);
  assert.equal((await suggest(candidate)).candidate,undefined);
  const html=await readFile(join(folder,'index.html'),'utf8');
  assert.match(html,/READY FOR REVIEW/);
  assert.match(html,/6\/6 policy controls passed/);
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

test('retirement CLI preserves the original exit code and exports a working regression',async t=>{
  const cwd=await work(t);
  const early=join(root,'examples/early.json');
  const owner=join(root,'examples/retirement.json');
  const blocked=run(cwd,'retirement','--contract',owner,'--plan',early);
  assert.equal(blocked.status,2,blocked.stderr);
  assert.match(blocked.stdout,/59 lost sessions out of 60/);
  assert.match(blocked.stdout,/4\/4 policy controls passed/);
  assert.match(blocked.stdout,/Retested proposal · READY/);
  const [folder]=await readdir(join(cwd,'out'));
  const exported=join(cwd,'out',folder,'retirement.test.mjs');
  const plan=JSON.parse(await readFile(join(cwd,'out',folder,'retested.json'),'utf8'));
  assert.deepEqual(plan,{version:1,retireAt:959});
  assert.match(await readFile(join(cwd,'out',folder,'review-brief.md'),'utf8'),/\+ retireAt = 959/);
  const env={...process.env};
  delete env.NODE_TEST_CONTEXT;
  for(const [name,status] of [['early',1],['retire-ready',0]]){
    const result=spawnSync(process.execPath,['--test',exported],{
      cwd:root,encoding:'utf8',timeout:45000,env:{...env,QS_PLAN:'examples/'+name+'.json'}
    });
    assert.equal(result.status,status,result.stdout+result.stderr);
    assert.match(result.stdout,/outgoing sessions follow the retirement contract/);
    if(status) assert.match(result.stdout,/ERR_JOSE_ALG_NOT_ALLOWED/);
  }
  const contract=JSON.parse(await readFile(owner,'utf8'));
  await writeFile(join(cwd,'missing.json'),JSON.stringify({...contract,lastIssuedAt:null}));
  const unknown=run(cwd,'retirement','--contract','missing.json','--plan',early,'--json');
  assert.equal(unknown.status,3);
  assert.deepEqual(JSON.parse(unknown.stdout).original.missing,['lastIssuedAt']);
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
