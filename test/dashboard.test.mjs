import test from 'node:test';
import assert from 'node:assert/strict';
import { listen } from '../src/dashboard.mjs';
import { readData } from '../src/contract.mjs';

const contract = await readData(new URL('../examples/campus.json',import.meta.url));
const plan = {version:1, rollbackAt:75};
const options = (origin,data) => ({
  method:'POST', headers:{origin,'content-type':'application/json'}, body:JSON.stringify(data)
});

test('local console uses submitted constraints, preserves the original verdict and exports a retest', async t=>{
  const {server,origin}=await listen();
  t.after(()=>server.close());
  const page=await fetch(origin);
  assert.equal(page.status,200);
  assert.match(page.headers.get('content-security-policy'),/connect-src 'self'/);
  const endpoint=origin+'/api/review';
  const run=async data=>(await fetch(endpoint,options(origin,data))).json();
  const custom={...contract,lastWarmSecond:58,deliverySeconds:[0],lastAllowedRollback:96};
  const {original,advice,regression}=await run({contract:custom,plan});
  assert.deepEqual(original.rules,custom);
  assert.equal(original.histories,59);
  assert.equal(original.verdict,'BLOCKED');
  assert.equal(advice.candidate.verdict,'READY');
  assert.equal(advice.candidate.change.rollbackAt,90);
  assert.match(regression,/required logins survive rollback/);
  const incomplete=await run({contract:{...custom,resolverSeconds:null},plan});
  assert.equal(incomplete.original.verdict,'INCOMPLETE');
  assert.equal(incomplete.advice.candidate,undefined);
});

test('reject cross-site, unsupported, oversized and malformed requests without reflecting inputs', async t=>{
  const {server,origin}=await listen();
  t.after(()=>server.close());
  const path=origin+'/api/review';
  assert.equal((await fetch(path, options('https://other.invalid',{}))).status,403);
  assert.equal((await fetch(path, {method:'POST',headers:{origin},body:'form'})).status,415);
  const bad=await fetch(path, options(origin,{contract,plan:{...plan,unexpected:'must-not-echo'}}));
  assert.equal(bad.status,400);
  assert.doesNotMatch(await bad.text(),/must-not-echo/);
  assert.equal((await fetch(path,options(origin,{contract,plan,extra:true}))).status,400);
  assert.equal((await fetch(path,options(origin,{v:'x'.repeat(33000)}))).status,413);
  assert.equal((await fetch(path,{...options(origin,{}),body:'{'})).status,400);
  assert.equal((await fetch(origin+'/package.json')).status,404);
  assert.equal((await fetch(origin+'/out/')).status,404);
});
