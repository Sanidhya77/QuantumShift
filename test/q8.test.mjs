import test from 'node:test';
import assert from 'node:assert/strict';
import { verify } from '../src/review.mjs';
import { suggest } from '../src/suggest.mjs';
import { label } from '../evaluation/q8/reference.mjs';
import { loadCases, baselines, inspect, score, summarize } from '../evaluation/q8/score.mjs';
import recorded from '../challenge/q8-results.json' with {type:'json'};

const cases = loadCases();
const find = id => cases.find(row=>row.id === id);

test('Q8 challenge scorecard accounts for every frozen label exactly once',()=>{
  assert.deepEqual(recorded.rows.map(r=>r.id),cases.map(r=>r.id));
  for (const row of recorded.rows) {
    const {expected} = find(row.id);
    assert.equal(row.expected,expected.verdict);
    assert.deepEqual(row.misses,expected.misses ?? []);
    assert.equal(row.histories,expected.histories ?? 0);
    assert.equal(row.late,expected.late ?? false);
  }
  assert.deepEqual(summarize(recorded.rows),recorded.summary);
});

test('Q8 freeze covers boundaries, policy-only blocks, infeasible deadlines and abstentions', () => {
  assert.equal(cases.length,20);
  assert.deepEqual(find('cooldown-52').expected.misses,[[35,4]]);
  assert.equal(find('cooldown-53').expected.verdict,'READY');
  assert.equal(find('expiry-45').expected.late,true);
  assert.equal(find('tight-42').expected.firstAllowedPass,null);
  assert.deepEqual(cases.filter(row=>row.expected.verdict==='INCOMPLETE').map(r=>r.id),
    ['unknown-52','unfinished-55']);
});

test('Q8 closed-form comparator agrees with countdown across the complete timing windows', () => {
  const seen = new Set();
  let seconds = 0;
  for (const input of cases) {
    const {owner,expected} = input;
    const profile = JSON.stringify(owner);
    if (seen.has(profile) || expected.reason) continue;
    seen.add(profile);
    for (let t=Math.max(owner.intermediarySeconds,owner.lastWarmSecond); t<=owner.lastAllowedRollback+1; t++) {
      const trial = {...input,plan:{version:1,rollbackAt:t}};
      assert.equal(baselines(trial,true).schedule,label(trial).verdict);
      seconds++;
    }
  }
  assert.equal(seen.size,5);
  assert.equal(seconds,100);
});

test('Q8 checks paired histories, denial evidence and invalid logins even when verdicts match',async()=>{
  const input = find('instant-40');
  const review = await verify(input.owner,input.plan);
  assert.deepEqual(inspect(input,review).problems,[]);
  const suggestion = await suggest(review);
  const paired = score(input,review,suggestion);
  assert.deepEqual(paired.problems,[]);
  assert.equal(paired.retest.extraSeconds,2);
  suggestion.candidate = {...suggestion.candidate,rules:{...input.owner,lastAllowedRollback:48}};
  assert.ok(score(input,review,suggestion).problems.includes('retest input'));
  const denied = review.rows.find(r=>r.name==='restored' && r.status===401);
  denied.lookups = 1;
  assert.ok(inspect(input,review).problems.includes('denial evidence'));
  denied.lookups = 0;
  const warm = review.rows.filter(r=>r.name==='warm');
  warm[1].firstRead = warm[0].firstRead;
  const invalid = review.rows.find(r=>r.name==='wrongIssuer');
  invalid.actual = 'accepted';
  invalid.status = 204;
  const observed = inspect(input,review);
  assert.equal(observed.grants,1);
  assert.ok(observed.problems.includes('extra or duplicate row'));
  assert.ok(observed.problems.includes('missing row'));
  assert.ok(observed.problems.includes('login outcome'));
  assert.equal(score(input,review,{}).missedRepair,true);
});

test('Q8 counts edits on incomplete reviews and separates abstention from a false block',async()=>{
  const input = find('unknown-52');
  const review = await verify(input.owner,input.plan);
  const row = score(input,review,{diff:'unverified change'});
  const totals = summarize([row]);
  assert.equal(totals.assistance.unnecessary,1);
  assert.deepEqual(totals.disagreements,[input.id]);
  assert.deepEqual(totals.methods.replay,{matched:1,missedBlocks:0,incorrectBlocks:0,incomplete:1});
});
