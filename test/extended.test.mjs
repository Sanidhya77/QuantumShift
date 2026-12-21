import test from 'node:test';
import assert from 'node:assert/strict';
import { references } from '../evaluation/extended/reference.mjs';
import { validateRecorded } from '../evaluation/extended/recorded.mjs';
import { compare } from '../evaluation/extended/summary.mjs';
import { checkTrace } from '../evaluation/extended/measure.mjs';

const {groups,trace}=references();

test('extended results reconcile with every reference group and reject altered counts',()=>{
  const report=validateRecorded(groups);
  const altered=structuredClone(report);
  altered.groups.matrix.methods.parser.matched--;
  assert.throws(()=>validateRecorded(groups,altered),/matrix/);
  const edited=structuredClone(report);
  edited.groups.timing.decisions.find(r=>r.id==='d0-75').retest=75;
  assert.throws(()=>validateRecorded(groups,edited),/d0-75/);
});

test('the last stale send and delivery jointly determine all five boundary pairs',()=>{
  for(let d=0;d<=4;d++) {
    const expected=t=>groups.timing.find(row=>row.id==='d'+d+'-'+t).expected;
    assert.deepEqual(expected(87+d).misses,[[58,d]]);
    assert.equal(expected(88+d).verdict,'READY');
    assert.equal(expected(89+d).verdict,'READY');
  }
  const historical=groups.timing.find(r=>r.id==='d0-75').expected;
  assert.equal(historical.histories,75);
  assert.deepEqual(historical.misses,Array.from({length:13},(_,i)=>[46+i,0]));
});

test('historical comparison checks warm keys, retained keys, reason, HTTP status and lookups',()=>{
  const rows=trace.filter(x=>x.delay==='75').flatMap(x=>{
    const history={delivery:0,firstRead:Number(x.warm)};
    return [{...history,name:'warm',ids:x.first},
      {...history,name:'restored',ids:x.seen,status:Number(x.status),lookups:Number(x.lookups),
        actual:x.reason||'accepted'}];
  });
  const row={problems:[]},review={change:{rollbackAt:75},rows};
  checkTrace(row,review,trace);
  assert.deepEqual(row.problems,[]);
  rows.find(x=>x.firstRead===50 && x.name==='restored').lookups++;
  checkTrace(row,review,trace);
  assert.deepEqual(row.problems,['trace second 50']);
});

test('retirement timing, deadlines, revocation and unknowns have separate labels',()=>{
  for(const direction of ['forward','rollback']) {
    const cases=groups.retirement.filter(x=>x.owner.direction===direction);
    assert.deepEqual(cases.map(x=>x.lost.length),[59,29,1,0,0,0,29,0,0,0]);
    assert.deepEqual(cases.map(x=>x.expected),['BLOCKED','BLOCKED','BLOCKED','READY','READY',
      'BLOCKED','BLOCKED','INCOMPLETE','READY','BLOCKED']);
    assert.equal(cases[6].earliest,null);
    assert.equal(cases[9].grants,1);
  }
});

test('HTTP boundary probes label exact parser capacity as blocked and the next byte as ready',()=>{
  assert.equal(groups.boundary.filter(x=>x.expected==='READY').length,9);
  for(const row of groups.boundary) {
    const size=row.fieldBytes+row.pathBytes;
    assert.ok(Math.abs(size-row.cap)<=1);
    assert.equal(row.expected,row.cap===size+1?'READY':'BLOCKED');
    assert.equal(row.predictions.lines,'READY');
  }
});

test('disagreement with a weaker rule is allowed, lost coverage and replay drift are visible',()=>{
  const inputs=[{id:'one',expected:'READY'},{id:'two',expected:'BLOCKED'}];
  const rows=inputs.map(({id,expected})=>({id,expected,problems:[],denials:0,
    predictions:{rule:'READY',replay:expected}}));
  const result=compare('identity',inputs,rows);
  assert.equal(result.methods.rule.missedBlocks,1);
  assert.deepEqual(result.disagreements,[]);
  assert.throws(()=>compare('identity',inputs,[rows[0],rows[0]]),/duplicate/);
  rows[1].predictions.replay='INCOMPLETE';
  assert.deepEqual(compare('identity',inputs,rows).disagreements,[{id:'two',problems:['verdict']}]);
});
