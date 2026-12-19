import test from 'node:test';
import assert from 'node:assert/strict';
import { readData } from '../src/contract.mjs';
import { retirement, retirementInputs } from '../src/retirement.mjs';

const owner = await readData(new URL('../examples/retirement.json',import.meta.url));
const plan = retireAt => ({version:1,retireAt});

for (const [direction,offset] of [['forward',0],['rollback',60]]) {
  test(direction+' retirement preserves the last issuance through its final valid second', async () => {
    const rules = {...owner,direction,lastIssuedAt:59+offset,deadline:960+offset};
    const result = await retirement(rules,plan(900+offset));
    const {original:r,advice:{candidate:c}} = result;
    assert.equal(r.verdict,'BLOCKED');
    assert.equal(r.lost,59);
    assert.equal(r.expired,1);
    assert.equal(r.rows.find(x=>x.name==='cutoff' && x.expected!==x.actual).issuedAt,1+offset);
    assert.equal(c.verdict,'READY');
    assert.deepEqual(c.rules,r.rules);
    assert.deepEqual(c.change,plan(959+offset));
    assert.notEqual(c.id,r.id);
    assert.equal(c.expired,60);
    assert.equal(c.lost,0);
    const row = name=>c.rows.find(x=>x.name===name);
    assert.equal(row('finalValid').at,958+offset);
    assert.equal(row('finalValid').status,204);
    assert.equal(row('expiryControl').actual,'ERR_JWT_EXPIRED');
    assert.equal(row('atExpiry').actual,'ERR_JOSE_ALG_NOT_ALLOWED');
    assert.equal(row('incoming').actual,'accepted');
    assert.equal(row('wrongAudience').actual,'ERR_JWT_CLAIM_VALIDATION_FAILED');
    assert.doesNotMatch(JSON.stringify(result),/eyJ[A-Za-z0-9_-]{12}|PRIVATE KEY|Bearer |demo-student|127\.0\.0\.1/);
    const ready = await retirement(rules,c.change);
    assert.equal(ready.original.id,c.id);
    assert.equal(ready.advice.candidate,undefined);
  });
}

test('a mandatory deadline cannot be extended and a missing bound cannot pass', async ()=>{
  const conflict = await retirement({...owner,deadline:950},plan(930));
  assert.equal(conflict.original.lost,29);
  assert.equal(conflict.original.verdict,'BLOCKED');
  assert.equal(conflict.advice.candidate,undefined);
  assert.match(conflict.advice.reason,/deadline/i);
  for(const key of ['lastIssuedAt','lifetimeSeconds','deadline']){
    const {original,advice}=await retirement({...owner,[key]:null},plan(900));
    assert.equal(original.verdict,'INCOMPLETE');
    assert.ok(original.missing.includes(key));
    assert.equal(original.rows.length,0);
    assert.equal(advice.candidate,undefined);
  }
  const late=await retirement({...owner,lastIssuedAt:null},plan(961));
  assert.equal(late.original.verdict,'BLOCKED');
  assert.ok(late.original.missing.length);
  assert.throws(()=>retirementInputs(owner,{...plan(900),deadline:980}));
  assert.throws(()=>retirementInputs(owner,{...plan(900),expected:'accepted'}));
  assert.throws(()=>retirementInputs({...owner,lastIssuedAt:120},plan(900)));
});

test('immediate revocation must reject an otherwise valid session at the switch',async ()=>{
  const rules={...owner,mode:'revoke'};
  const immediate=await retirement(rules,plan(60));
  assert.equal(immediate.original.verdict,'READY');
  assert.equal(immediate.original.lost,0);
  assert.equal(immediate.advice.candidate,undefined);
  const delayed=await retirement(rules,plan(61));
  assert.equal(delayed.original.verdict,'BLOCKED');
  assert.ok(delayed.original.grants>0);
  assert.equal(delayed.advice.candidate,undefined);
});
