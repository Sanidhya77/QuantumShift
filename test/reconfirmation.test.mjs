import test from 'node:test';
import assert from 'node:assert/strict';
import { readData } from '../src/contract.mjs';
import { assess } from '../research/rollback/assess.mjs';
import { compare } from '../research/rollback/reconfirm.mjs';

const read=name=>readData(new URL('../research/rollback/'+name+'.json',import.meta.url));
const trace=await read('observed-in-flight');

test('unchanged real-clock replication agrees on all eight decisions and key lookups',async()=>{
  const earlier=await read('in-flight'),repeat=await read('repeated-in-flight');
  const decisions=rows=>rows.map(({name,outcome,lookups,ids})=>({name,outcome,lookups,ids}));
  assert.equal(repeat.length,8);
  assert.deepEqual(decisions(repeat),decisions(earlier));
  const slow=repeat.find(x=>x.name==='slow-B');
  const expiry=repeat[0].filledMs+60000;
  assert.ok(slow.atMs<expiry && slow.completedMs>expiry);
  assert.ok(Math.abs(slow.completedMs-slow.atMs-3000)<=500);
  for(const row of repeat){
    assert.ok(Math.abs(row.atMs-earlier.find(x=>x.name===row.name).atMs)<=500);
  }
});

test('independent elapsed repetitions agree on decisions despite different timing',async()=>{
  const repeat=await read('observed-repeat');
  assert.equal(assess(repeat).status,'REPRODUCED');
  const decisions=t=>t.rows.map(x=>[x.name,x.outcome,x.lookups,x.ids,x.coolingBefore]);
  assert.deepEqual(decisions(trace),decisions(repeat));
});

test('measured JOSE results agree with the controlled model without approving the 90 s plan',async()=>{
  const {assessment,controlled}=await compare(trace);
  assert.deepEqual(assessment,{status:'REPRODUCED',issues:[],differences:[]});
  assert.deepEqual(controlled.map(r=>[r.clock,r.rollbackAt,r.verdict,r.checks,r.failures]),[
    ['controlled',90,'BLOCKED',600,1],['controlled',93,'READY',600,0]
  ]);
  const comparisons=controlled.flatMap(r=>r.comparisons);
  assert.equal(comparisons.length,4);
  assert.ok(comparisons.every(r=>r.match));
  assert.deepEqual(comparisons.map(x=>x.http),[204,204,401,204]);
  assert.doesNotMatch(JSON.stringify(trace),/eyJ[A-Za-z0-9_-]{12}|PRIVATE KEY|Bearer |127\.0\.0\.1|student/);
});

test('late, incomplete or inconsistent clocks and response traces are inconclusive',()=>{
  for(const edit of [
    t=>{t.wallDriftMs=501;},
    t=>{t.rows.pop();},
    t=>{t.rows[6].atMs=91001;},
    t=>{t.rows[2].installedMs=null;},
    t=>{delete t.rows[6].coolingBefore;},
    t=>{t.reads[2].releasedMs=t.reads[2].selectedMs;},
    t=>{t.reads[2].ids='ABC';},
    t=>{t.rows[3].outcome='ERR_JWKS_TIMEOUT';},
    t=>{t.reads.pop();}
  ]){
    const copy=structuredClone(trace);
    edit(copy);
    assert.equal(assess(copy).status,'INCONCLUSIVE');
  }
});

test('a different observed decision under qualifying timing is reported separately',()=>{
  for(const name of ['delayed-C','prior-A','active-B','independent-C','same-C-retry']){
    const copy=structuredClone(trace);
    const row=copy.rows.find(x=>x.name===name);
    row.outcome=row.outcome==='accepted'?'ERR_JWKS_NO_MATCHING_KEY':'accepted';
    assert.deepEqual(assess(copy),{status:'DIFFERENT',issues:[],differences:[name]});
  }
});
