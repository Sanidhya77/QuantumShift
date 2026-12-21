import test from 'node:test';
import assert from 'node:assert/strict';
import { freshCases } from '../evaluation/assistance/cases.mjs';
import { verify } from '../src/review.mjs';
import { suggest } from '../src/suggest.mjs';
import { preview } from '../src/proposal.mjs';
import { migrationBrief } from '../src/brief.mjs';

const cases=freshCases();
const find=id=>cases.find(input=>input.id===id);
async function run(input) {
  const original=await verify(input.owner,input.plan);
  const before=structuredClone(original);
  const advice=await suggest(original);
  assert.deepEqual(original,before);
  return {original,advice};
}

test('an early warm horizon limits the wait and one earlier second still denies the same history',async()=>{
  const input=find('short-window-20');
  const {original,advice}=await run(input);
  const {evidence,candidate}=advice;
  assert.equal(original.verdict,'BLOCKED');
  assert.equal(advice.status,'verified');
  assert.equal(evidence.limiting.installedAt,8);
  assert.equal(evidence.retrySeconds,14);
  assert.equal(evidence.earliest,22);
  assert.equal(evidence.retested.actual,'accepted');
  assert.equal(evidence.retested.lookups,1);
  assert.deepEqual(candidate.rules,original.rules);
  assert.deepEqual(candidate.change,{version:1,rollbackAt:22});
  assert.equal(candidate.verdict,'READY');
  assert.equal(candidate.rows.length,original.rows.length);
  const earlier=await verify(input.owner,{version:1,rollbackAt:21});
  assert.equal(earlier.rows[evidence.limiting.row-1].actual,'ERR_JWKS_NO_MATCHING_KEY');
  assert.deepEqual(advice.patch,[{op:'test',path:'/rollbackAt',value:20},{op:'replace',path:'/rollbackAt',value:22}]);
  assert.equal((await suggest(candidate)).status,'unchanged');
  assert.doesNotMatch(migrationBrief(original,advice),/PRIVATE KEY|Bearer |eyJ[A-Za-z0-9_-]{12}|student|127\.0\.0\.1|[A-Z]:\\Users/);
  for(const change of [{verdict:'INCOMPLETE'},{missing:['history']},{grants:1},
    {rules:{...candidate.rules,headerBytes:8192}},{change:{version:1,rollbackAt:24}},
    {policy:{passed:5,required:6}},{rows:candidate.rows.slice(1)}]) {
    const result=preview(original,{...candidate,...change},'rollbackAt',22,'',evidence);
    assert.equal(result.status,'withheld');
    assert.equal(result.candidate,undefined);
    assert.equal(result.patch,undefined);
  }
});

test('the last permitted second is eligible but an infeasible deadline produces no patch',async()=>{
  const accepted=await run(find('inclusive-19'));
  assert.equal(accepted.advice.candidate.change.rollbackAt,20);
  const {original,advice}=await run(find('conflict-29'));
  assert.equal(original.verdict,'BLOCKED');
  assert.equal(advice.status,'deadline');
  assert.equal(advice.evidence.earliest,32);
  assert.equal(advice.evidence.deadline,31);
  assert.equal(advice.candidate,undefined);
  assert.equal(advice.patch,undefined);
  assert.match(migrationBrief(original,advice),/32 s exceeds the 31 s deadline/);
});

test('coverage gaps, unexpected rejections and transport failures never produce an edit',async()=>{
  const input=find('immediate-16');
  const original=await verify(input.owner,input.plan);
  for(const edit of [
    rows=>rows.pop(),
    rows=>{rows.find(row=>row.status===401 && row.name==='restored').lookups=1;},
    rows=>{rows.find(row=>row.name==='wrongIssuer').claim='aud';}
  ]) {
    const review=structuredClone(original);
    edit(review.rows);
    const result=await suggest(review);
    assert.equal(result.candidate,undefined);
    assert.equal(result.diff,undefined);
  }
  const incomplete=await run(find('unknown-21'));
  assert.equal(incomplete.advice.status,'incomplete');
  assert.match(incomplete.advice.reason,/cooldownSeconds/);
  const failed=await run({...input,owner:{...input.owner,headerBytes:512}});
  assert.equal(failed.advice.status,'transport');
  assert.equal(failed.advice.patch,undefined);
});
