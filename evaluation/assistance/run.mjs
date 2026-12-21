import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import { freshCases } from './cases.mjs';
import { suggest as previous } from './baseline.mjs';
import { suggest } from '../../src/suggest.mjs';
import { verify } from '../../src/review.mjs';
import { references } from '../extended/reference.mjs';
import { compare } from '../extended/summary.mjs';
import { score, summarize, inspect } from '../q8/score.mjs';
import { label } from '../q8/reference.mjs';
import archive from '../../challenge/extended-results.json' with {type:'json'};
import q8 from '../../challenge/q8-results.json' with {type:'json'};

const {values}=parseArgs({options:{json:{type:'boolean'}}});
const {groups}=references();
const report={freeze:'3a7fe09',node:process.version,groups:{}};

async function evaluate(name,inputs) {
  const old=[],current=[],boundaries=new Map(),cases=[];
  for(const input of inputs) {
    const {owner,plan,id,expected}=input;
    const original=await verify(owner,plan);
    const baseline=await previous(structuredClone(original));
    const advice=await suggest(structuredClone(original));
    const prior=score(input,original,baseline), next=score(input,original,advice);
    assert.deepEqual(prior.problems,[],id+' baseline drift');
    assert.deepEqual(next.problems,[],id+' candidate drift');
    old.push(prior);
    current.push(next);
    const {candidate,evidence}=advice;
    const feasible=expected.misses?.length>0 && expected.firstAllowedPass!==null;
    assert.equal(Boolean(candidate),feasible,id);
    assert.equal(evidence.reviewId,original.id);
    if(candidate) {
      const at=candidate.change.rollbackAt;
      assert.equal(at,expected.firstAllowedPass,id);
      assert.equal(advice.status,'verified');
      assert.deepEqual(candidate.rules,original.rules);
      assert.deepEqual(candidate.policy,{required:6,passed:6});
      assert.equal(candidate.verdict,'READY');
      assert.deepEqual(advice.patch,[{op:'test',path:'/rollbackAt',value:plan.rollbackAt},
        {op:'replace',path:'/rollbackAt',value:at}]);
      const key=JSON.stringify([owner,at]);
      if(!boundaries.has(key)) {
        const before={id,owner,plan:{version:1,rollbackAt:at-1}};
        const result=await verify(owner,before.plan);
        assert.deepEqual(inspect({...before,expected:label(before)},result).problems,[],id);
        assert.equal(result.verdict,'BLOCKED');
        boundaries.set(key,result);
      }
      const {firstRead,delivery}=evidence.limiting;
      const before=boundaries.get(key).rows.find(row=>row.name==='restored' &&
        row.firstRead===firstRead && row.delivery===delivery);
      assert.equal(before?.actual,'ERR_JWKS_NO_MATCHING_KEY',id);
      assert.equal(before.lookups,0);
    } else {
      assert.equal(advice.patch,undefined);
      assert.equal(advice.diff,undefined);
      if(expected.misses?.length) assert.equal(advice.status,'deadline',id);
    }
    cases.push({id,submitted:original.verdict,previous:prior.retest?.at??null,
      previousVerdict:prior.retest?.verdict??null,action:advice.status,verified:next.retest?.at??null});
  }
  if(name==='q8') assert.deepEqual(old,q8.rows);
  if(name==='timing') assert.deepEqual(compare(name,inputs,old),archive.groups.timing);
  const before=summarize(old).assistance,after=summarize(current).assistance;
  assert.equal(after.extraSeconds,0);
  return {submissions:inputs.length,precedingSecondsBlocked:boundaries.size,before,after,cases};
}

for(const [name,inputs] of Object.entries({fresh:freshCases(),timing:groups.timing,q8:groups.q8})) {
  const start=performance.now();
  const group=report.groups[name]=await evaluate(name,inputs);
  console.error(name,'ms',Math.round(performance.now()-start));
  if(!values.json) {
    console.log(name,group.submissions,'submissions ·',group.precedingSecondsBlocked,'preceding seconds blocked');
    console.table({previous:group.before,current:group.after});
    console.table(group.cases);
  }
}
if(values.json) console.log(JSON.stringify(report,null,2));
