import test from 'node:test';
import assert from 'node:assert/strict';
import { readData } from '../src/contract.mjs';
import { verify, mismatches } from '../src/review.mjs';

const rules = await readData(new URL('../examples/campus.json',import.meta.url));
const original = await readData(new URL('../examples/rollback.json',import.meta.url));

test('same restored login diverges only on intermediate histories, without changing the process clock', async () => {
  const clock=Date.now;
  const r=await verify(rules,original);
  assert.equal(clock,Date.now);
  assert.equal(r.histories,147);
  assert.equal(r.verdict,'BLOCKED');
  assert.equal(r.denials,29);
  const failures=mismatches(r);
  assert.deepEqual(failures.filter(f=>!f.delivery).map(f=>f.firstRead),
    Array.from({length:13},(_,i)=>i+46));
  assert(failures.every(f=>f.name==='restored' && f.actual==='ERR_JWKS_NO_MATCHING_KEY' &&
    f.lookups===0 && f.status===401 && f.ids==='AB'));
  assert.equal(r.rows[0].status,204);
  assert.equal(r.rows[0].ids,'ABC');
  assert.equal(r.rows.filter(f=>f.name==='expired' && f.actual==='ERR_JWT_EXPIRED').length,3);
  assert.doesNotMatch(JSON.stringify(r),/eyJ[A-Za-z0-9_-]{15}|PRIVATE KEY|Bearer /);
});

test('a 90-second plan still misses the key delivered at 61 seconds', async () => {
  const r=await verify(rules,{...original,rollbackAt:90});
  assert.deepEqual(mismatches(r).map(f=>[f.firstRead,f.delivery,f.installedAt]),[[58,3,61]]);
});

test('evaluation boundary is exclusive, and policy can still block a working schedule', async () => {
  const data=await readData(new URL('./fixtures/evaluation.json',import.meta.url));
  // Preserve the original mistaken label in the fixture. See challenge/EVIDENCE.md.
  const corrected = [
    {rollbackAt:46, expected:'BLOCKED', misses:[[33,2]]},
    {rollbackAt:47, expected:'READY', misses:[]},
    ...data.cases.slice(1)
  ];
  for(const {rollbackAt,expected,misses} of corrected) {
    const r=await verify(data.contract,{version:1,rollbackAt});
    const last = r.rows.find(row=>row.name==='restored' && row.firstRead===33 && row.delivery===2);
    assert.equal(last.lookups,rollbackAt < 35 + data.contract.cooldownSeconds ? 0 : 1);
    assert.equal(r.verdict,expected);
    assert.deepEqual(mismatches(r).filter(f=>f.status===401).map(f=>[f.firstRead,f.delivery]),misses);
    if (rollbackAt > data.contract.lastAllowedRollback) assert.equal(mismatches(r)[0].name,'deadline');
  }
});

test('insufficient coverage abstains, a transport refusal cannot satisfy a negative control', async () => {
  const r=await verify({...rules,intermediarySeconds:null},original);
  assert.equal(r.verdict,'INCOMPLETE');
  assert.deepEqual(r.rows,[]);
  const small=await verify({...rules,lastWarmSecond:3,headerBytes:512},original);
  assert.equal(small.verdict,'BLOCKED');
  assert(mismatches(small).some(f=>f.name==='wrongAudience' && f.status===431));
});
