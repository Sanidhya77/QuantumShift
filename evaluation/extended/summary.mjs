import assert from 'node:assert/strict';
import { summarize } from '../q8/score.mjs';

export function compare(name,inputs,rows) {
  assert.deepEqual(rows.map(row=>row.id),inputs.map(input=>input.id),'Missing, reordered or duplicate case');
  const disagreements=[];
  for(const [i,row] of rows.entries()) {
    assert.equal(row.expected,inputs[i].expected.verdict ?? inputs[i].expected);
    assert.deepEqual(Object.keys(row.predictions),Object.keys(rows[0].predictions));
    for(const value of Object.values(row.predictions)) assert.ok(['BLOCKED','READY','INCOMPLETE'].includes(value));
    const problems=[...row.problems];
    if(row.predictions.replay!==row.expected && !problems.includes('verdict')) problems.push('verdict');
    if(problems.length) disagreements.push({id:row.id,problems});
  }
  const {methods,submitted,assistance}=summarize(rows);
  const counts=Object.fromEntries(['READY','BLOCKED','INCOMPLETE'].map(v=>[v,rows.filter(r=>r.expected===v).length]));
  const timed=name==='timing' || name==='q8';
  const plans=timed || name==='retirement';
  if(!timed) {
    delete submitted.histories;
    delete assistance.histories;
  }
  if(!plans) submitted.grants=null;
  const result={cases:rows.length,counts,methods,submitted,disagreements};
  if(plans) result.assistance=assistance;
  if(name==='retirement') submitted.lost=rows.reduce((sum,r)=>sum+r.lost,0);
  if(name!=='q8') {
    // Keep all plan decisions and only divergent HTTP predictions in the public scorecard.
    result.decisions=rows.filter(r=>plans || name==='identity' ||
      Object.values(r.predictions).some(v=>v!==r.expected)).map(r=>({
        id:r.id,expected:r.expected,disagree:Object.keys(methods).filter(k=>r.predictions[k]!==r.expected),
        denials:r.denials,...(plans?{grants:r.grants,retest:r.retest?.at??null}: {})
      }));
  }
  return result;
}

export function print(report) {
  for(const [name,g] of Object.entries(report.groups)) {
    console.log('\n'+name+' · '+g.cases+' cases',g.counts);
    console.table(g.methods);
    console.log('Submitted',g.submitted);
    if(g.assistance) console.log('Retests',g.assistance);
    if(g.disagreements.length) console.error(g.disagreements);
  }
}
