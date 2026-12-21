import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { decision, readData } from '../src/contract.mjs';
import { assessEvidence, rollbackChecks } from '../src/policy.mjs';
import { verify } from '../src/review.mjs';
import { suggest } from '../src/suggest.mjs';
import { retirement } from '../src/retirement.mjs';

const example = name=>readData(new URL('../examples/'+name+'.json',import.meta.url));
const owner = await example('campus');
const plan = await example('ready');
let ready;
before(async()=>{
  ready = await verify(owner,plan);
  assert.equal(ready.verdict,'READY');
});

const controls = {
  wrongIssuer:['ERR_JWT_CLAIM_VALIDATION_FAILED','iss'],
  wrongAudience:['ERR_JWT_CLAIM_VALIDATION_FAILED','aud'],
  changedSignature:['ERR_JWS_SIGNATURE_VERIFICATION_FAILED',null],
  expired:['ERR_JWT_EXPIRED','exp'],
  expiryControl:['ERR_JWT_EXPIRED','exp']
};
function checkControls(t,review,count) {
  const selected=review.rows.filter(row=>row.policyControl);
  assert.deepEqual(review.policy,{required:count,passed:count});
  assert.equal(selected.length,count);
  assert.deepEqual(selected.map(x=>x.name).sort(),
    ['wrongIssuer','wrongAudience','changedSignature',...(count===6?['expired','expired','expired']:['expiryControl'])].sort());
  for (const row of selected) {
    assert.deepEqual([row.actual,row.claim],controls[row.name]);
    assert.equal(row.layer,'verification');
    assert.equal(row.status,401);
    assert.equal(row.identityMatch,null);
  }
  assert.ok(review.rows.some(row=>row.status===204 && row.identityMatch===true));
  assert.equal(review.grants,0);
  assert.deepEqual(review.missing,[]);
  assert.doesNotMatch(JSON.stringify(review),/eyJ[A-Za-z0-9_-]{12}|PRIVATE KEY|Bearer |demo-student|campus\.example|other\.invalid|other-api/);
  t.diagnostic([review.rules.direction ?? 'restored login',review.change.rollbackAt ?? review.change.retireAt,
    review.verdict,review.id,count+' policy controls passed',review.denials+' unexpected denials'].join(' · '));
}

test('Q7 measured rollback controls stay denied on submitted and retested plans',async t=>{
  const original=await verify(owner,await example('rollback'));
  assert.equal(original.verdict,'BLOCKED');
  const {candidate}=await suggest(original);
  assert.equal(candidate.change.rollbackAt,91);
  assert.equal(candidate.verdict,'READY');
  assert.deepEqual(candidate.rules,ready.rules);
  for(const review of [original,candidate]) checkControls(t,review,6);
});

for(const [direction,offset] of [['forward',0],['rollback',60]]) {
  test('Q7 measured '+direction+' retirement controls survive a timing correction',async t=>{
    const rules={...await example('retirement'),direction,lastIssuedAt:59+offset,deadline:960+offset};
    const {original,advice:{candidate}}=await retirement(rules,{version:1,retireAt:900+offset});
    assert.equal(original.verdict,'BLOCKED');
    assert.equal(candidate.verdict,'READY');
    assert.deepEqual(original.rules,candidate.rules);
    for(const review of [original,candidate]) checkControls(t,review,4);
  });
}

// Deliberately incorrect decisions exist only in this test. No adapter option
// can override authentication or supply observations to the CLI or dashboard.
function stub(edit) {
  const observations=structuredClone(ready.rows);
  edit(observations);
  const checks=rollbackChecks(owner,plan);
  const evidence=assessEvidence(checks,observations);
  return {...evidence,...decision(evidence.rows,evidence.missing)};
}

test('Q7 stub counts each invalid grant even if the observation relabels itself',async()=>{
  for(const name of ['wrongIssuer','wrongAudience','changedSignature','expired']) {
    const result=stub(rows=>Object.assign(rows.find(x=>x.name===name),{
      actual:'accepted',expected:'accepted',status:204,claim:null,identityMatch:true
    }));
    assert.equal(result.verdict,'BLOCKED');
    assert.equal(result.grants,1);
    assert.equal(result.denials,0);
    assert.equal(result.policy.passed,5);
    assert.equal((await suggest({...ready,...result})).candidate,undefined);
  }
});

test('Q7 stub distinguishes wrong claims, wrong reasons and HTTP refusal from a policy denial',()=>{
  for(const patch of [{claim:'aud'},{actual:'ERR_JWT_EXPIRED',claim:'exp'},
    {status:431,actual:'HTTP_431',layer:'transport',claim:null}]) {
    const result=stub(rows=>Object.assign(rows.find(x=>x.name==='wrongIssuer'),patch));
    assert.equal(result.verdict,'BLOCKED');
    assert.equal(result.policy.passed,5);
    assert.equal(result.failures,1);
    assert.equal(result.grants+result.denials,0);
  }
});

test('Q7 missing bounds abstain, while a known deadline violation still blocks',async()=>{
  for(const name of ['intermediarySeconds','resolverSeconds','cooldownSeconds','deliverySeconds',
    'lastWarmSecond','lastAllowedRollback']) {
    const review=await verify({...owner,[name]:null},plan);
    assert.deepEqual(review.missing,[name]);
    assert.equal(review.verdict,'INCOMPLETE');
    assert.equal(review.policy,null);
    assert.equal((await suggest(review)).candidate,undefined);
  }
  const late=await verify({...owner,lastAllowedRollback:92,deliverySeconds:null},plan);
  assert.equal(late.verdict,'BLOCKED');
  assert.deepEqual(late.missing,['deliverySeconds']);
  assert.equal(late.rows[0].name,'deadline');
});

test('Q7 stub detects substituted histories, missing claim evidence and inconsistent observations',()=>{
  const find=(rows,name)=>rows.find(row=>row.name===name);
  for(const edit of [
    rows=>rows.splice(rows.indexOf(find(rows,'wrongAudience')),1),
    rows=>{find(rows,'wrongAudience').claim=null;},
    rows=>{find(rows,'wrongIssuer').status=204;},
    rows=>{find(rows,'changedSignature').layer='transport';},
    rows=>{find(rows,'warm').installedAt++;},
    rows=>{find(rows,'warm').ids='';},
    rows=>{find(rows,'active').identityMatch=null;},
    rows=>{find(rows,'expired').cohort='active';},
    rows=>{find(rows,'warm').firstRead=1;find(rows,'warm').at=1;find(rows,'warm').installedAt=1;},
    rows=>{rows.find(x=>x.name==='restored' && x.firstRead===2).firstRead=3;}
  ]) {
    const result=stub(edit);
    assert.equal(result.verdict,'INCOMPLETE');
    assert.ok(result.missing.length);
  }
  const combined=stub(rows=>{
    rows.pop();
    Object.assign(find(rows,'changedSignature'),{actual:'accepted',status:204,identityMatch:true});
  });
  assert.equal(combined.verdict,'BLOCKED');
  assert.equal(combined.grants,1);
  assert.ok(combined.missing.length);
});
