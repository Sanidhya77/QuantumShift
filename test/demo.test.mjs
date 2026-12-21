import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, copyFile, mkdtemp, mkdir, readdir, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { audit, basePath, inspect, parsePolicy } from '../engine.mjs';
import { verify } from '../src/review.mjs';
import { readData } from '../src/contract.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const source = await readFile(basePath,'utf8');

test('scope is limited to a supported literal policy and named targets', () => {
  assert.throws(()=>inspect('throw Error("unexpected");','ML-DSA-44'));
  assert.throws(()=>inspect(source,'auto'));
  assert.throws(()=>inspect(source.replace('4096','-10'),'ML-DSA-44'));
  assert.deepEqual(inspect(source,'ML-DSA-44').findings.map(f=>f.line),[4,5,6,7]);
});

test('direct switch breaks three cases, staged policy preserves sessions and denies invalid tokens',async()=>{
  const r = await audit();
  assert.equal(r.ready,true);
  assert.equal(r.remaining,840);
  assert.deepEqual(r.checks.filter(c=>!c.pass).map(c=>c.actual),
    ['ERR_JOSE_ALG_NOT_ALLOWED','ERR_JWKS_NO_MATCHING_KEY','ERR_JOSE_ALG_NOT_ALLOWED']);
  assert.equal(r.checks.filter(c=>c.phase==='Candidate' && c.pass).length,13);
  assert.equal(r.checks.find(c=>c.name==='At expiry').actual,'ERR_JWT_EXPIRED');
  assert.ok(r.bytes.target > r.bytes.rsa);
  assert.equal(parsePolicy(r.source.prepare).signWith,'RS256');
  assert.deepEqual(parsePolicy(r.source.retire).verifyWith,[r.target]);
});

test('oversize candidates fail at the HTTP boundary',async()=>{
  for (const target of ['ML-DSA-65','ML-DSA-87']) {
    const r=await audit(target);
    assert.equal(r.ready,false);
    assert.deepEqual(r.checks.filter(c=>c.phase==='Candidate'&&!c.pass).map(c=>c.actual),[431]);
  }
});

test('CLI checks approval and restricts writes to a new directory in a disposable copy',async t=>{
  const cwd=await mkdtemp(join(root,'tmp-qs-test-'));
  t.after(()=>rm(cwd,{recursive:true,force:true}));
  await mkdir(join(cwd,'example'));
  for(const path of ['cli.mjs','engine.mjs','report.mjs','package-lock.json','example/course-api.mjs','example/auth-policy.mjs'])
    await copyFile(join(root,path),join(cwd,path));
  const run=(...args)=>spawnSync(process.execPath,['cli.mjs',...args],{cwd,encoding:'utf8',timeout:20000});
  const review=run('audit','ML-DSA-44','--json');
  assert.equal(review.status,0,review.stderr);
  const approved=JSON.parse(review.stdout);
  const blocked=run('audit','ML-DSA-65','--json');
  assert.equal(blocked.status,2);
  assert.equal(run('stage','ML-DSA-44').status,1);
  assert.match(run('stage','ML-DSA-44','--approve','stale').stderr,/mismatch/);
  assert.match(run('stage','ML-DSA-65','--approve',JSON.parse(blocked.stdout).digest).stderr,/Blocked/);
  assert.ok(!(await readdir(cwd)).includes('out'));
  const ok=run('stage','ML-DSA-44','--approve',approved.digest);
  assert.equal(ok.status,0,ok.stderr);
  const dirs=await readdir(join(cwd,'out'));
  assert.equal(dirs.length,1);
  for(const [phase,s] of Object.entries(approved.source))
    assert.equal(await readFile(join(cwd,'out',dirs[0],phase+'.mjs'),'utf8'),s);
  assert.equal(await readFile(join(cwd,'example/auth-policy.mjs'),'utf8'),source);
});

test('MCP client can inspect and audit, never stage',async t=>{
  const client=new Client({name:'demo-test',version:'1.0.0'});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,'mcp.mjs')],stderr:'ignore'}));
  t.after(()=>client.close());
  const {tools}=await client.listTools();
  assert.ok(tools.every(tool=>tool.annotations.readOnlyHint && !tool.annotations.destructiveHint));
  assert.deepEqual(tools.map(x=>x.name).sort(),['audit_demo_migration','inspect_demo_policy']);
  for(const {name} of tools) {
    const result=await client.callTool({name,arguments:{target:'ML-DSA-44'}});
    assert.ok(!result.isError);
    const r=JSON.parse(result.content[0].text);
    assert.equal(r.findings.length,4);
    if(name==='audit_demo_migration') assert.equal(r.ready,true);
  }
  const compare=target=>client.callTool({name:'audit_demo_migration',arguments:{target,scenario:'rollback'}});
  assert.equal((await compare('ML-DSA-65')).isError,true);
  const response=await compare('ML-DSA-44');
  assert.ok(!response.isError);
  const {original,candidate,status,evidence,patch,brief}=JSON.parse(response.content[0].text);
  assert.equal(status,'verified');
  assert.equal(evidence.reviewId,original.id);
  assert.equal(evidence.limiting.installedAt,61);
  assert.equal(evidence.retested.status,204);
  assert.deepEqual(patch,[{op:'test',path:'/rollbackAt',value:75},{op:'replace',path:'/rollbackAt',value:91}]);
  assert.ok(brief.includes(original.id) && brief.includes(candidate.id));
  const owner=await readData(join(root,'examples/campus.json'));
  const plan=await readData(join(root,'examples/rollback.json'));
  assert.equal(original.id,(await verify(owner,plan)).id);
  assert.equal(original.verdict,'BLOCKED');
  assert.deepEqual(original.policy,{passed:6,required:6});
  assert.deepEqual(candidate.policy,original.policy);
  assert.equal(original.firstMismatch.status,401);
  assert.equal(candidate.verdict,'READY');
  assert.deepEqual(original.rules,candidate.rules);
});
