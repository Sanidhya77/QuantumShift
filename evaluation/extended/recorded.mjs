import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { baselines } from '../q8/score.mjs';
import { label } from '../q8/reference.mjs';
import previous from '../../challenge/q8-results.json' with {type:'json'};
import { compare } from './summary.mjs';

const verdict=pass=>pass?'READY':'BLOCKED';

function reconstruct(name,input,at) {
  const {id}=input;
  const expected=input.expected.verdict ?? input.expected;
  const row={id,expected,problems:[],grants:0,denials:0};
  if(name==='timing') {
    // Every startup history in this grid is old enough to retry.
    row.predictions=baselines(input,true);
    row.histories=input.expected.histories;
    row.denials=input.expected.misses.length;
    const first=input.expected.firstAllowedPass;
    assert.equal(at!==null,Boolean(row.denials && first!==null),id);
    if(at!==null) {
      assert.ok(Number.isInteger(at) && at>input.plan.rollbackAt && at<=input.owner.lastAllowedRollback,id);
      const next=label({...input,plan:{version:1,rollbackAt:at}});
      assert.equal(next.verdict,'READY',id);
      row.retest={at,verdict:next.verdict,histories:next.histories,denials:0,grants:0,extraSeconds:at-first};
    }
  } else if(name==='retirement') {
    row.predictions={...input.predictions};
    row.lost=input.lost.length;
    row.denials=row.lost+Number(row.lost>0);
    row.grants=input.grants;
    assert.equal(at!==null,input.earliest!==null,id);
    if(at!==null) {
      assert.ok(Number.isInteger(at) && at>=input.earliest && at<=input.owner.deadline,id);
      row.retest={at,verdict:'READY',grants:0,denials:0,extraSeconds:at-input.earliest};
    }
  } else if(name==='identity') {
    row.predictions={names:'READY',material:verdict(id!=='reused'),prepublished:verdict(id==='retained')};
    row.denials=input.denials;
  } else {
    row.predictions={...input.predictions};
    row.denials=Number(expected==='BLOCKED');
  }
  row.predictions.replay=expected;
  return row;
}

// Check the published counts against the reference inputs without claiming a new run.
export function validateRecorded(groups,report=JSON.parse(readFileSync(
  new URL('../../challenge/extended-results.json',import.meta.url),'utf8'))) {
  assert.equal(report.freeze,'21a130a');
  assert.deepEqual(Object.keys(report.groups),Object.keys(groups));
  for(const [name,inputs] of Object.entries(groups)) {
    const saved=report.groups[name];
    const edits=new Map(saved.decisions?.map(r=>[r.id,r.retest]));
    const rows=name==='q8'?structuredClone(previous.rows):
      inputs.map(input=>reconstruct(name,input,edits.get(input.id)));
    assert.deepEqual(saved,compare(name,inputs,rows),'Published results differ from reference · '+name);
  }
  return report;
}
