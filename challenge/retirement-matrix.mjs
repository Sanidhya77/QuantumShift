// Reproduce the eight planned retirement cases in research/verification-first.md.
import assert from 'node:assert/strict';
import { readData } from '../src/contract.mjs';
import { retirement } from '../src/retirement.mjs';

const fixture=await readData(new URL('../examples/retirement.json',import.meta.url));
const reviews=[];
for(const [direction,offset] of [['forward',0],['rollback',60]]){
  const rules={...fixture,direction,lastIssuedAt:59+offset,deadline:960+offset};
  for(const [time,losses] of [[900,59],[930,29],[959,0],[960,0]]){
    const retireAt=time+offset;
    const {original:r,advice:{candidate:c}}=await retirement(rules,{version:1,retireAt});
    const firstExpiry=offset+rules.lifetimeSeconds;
    const lastExpiry=rules.lastIssuedAt+rules.lifetimeSeconds;
    assert.equal(r.lost,losses);
    assert.equal(r.expired,60-losses);
    assert.equal(r.verdict,losses?'BLOCKED':'READY');
    assert.equal(c?.change.retireAt,losses?lastExpiry:undefined);
    if(c) {
      assert.deepEqual(c.rules,rules);
      assert.equal(c.verdict,'READY');
    }
    reviews.push({direction,retireAt,firstExpiryRule:retireAt>=firstExpiry,
      lastExpiryRule:retireAt>=lastExpiry,verdict:r.verdict,lost:r.lost,
      expired:r.expired,checks:r.rows.length,mismatches:r.failures,id:r.id,retest:c?.id??null});
  }
}
console.log(JSON.stringify({node:process.version,scope:'Synthetic sessions, zero leeway, immediate policy changes',reviews},null,2));
