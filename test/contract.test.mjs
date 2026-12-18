import test from 'node:test';
import assert from 'node:assert/strict';
import { readData, inputs, decision } from '../src/contract.mjs';

const rules = await readData(new URL('../examples/campus.json',import.meta.url));
const plan = await readData(new URL('../examples/rollback.json',import.meta.url));

test('proposal cannot rewrite coverage, authorize a URL or change the target', () => {
  assert.deepEqual(inputs(rules,plan).missing,[]);
  for(const extra of [{expected:'accepted'}, {deliverySeconds:[0]}, {url:'https://example.invalid'}])
    assert.throws(()=>inputs(rules,{...plan,...extra}));
  for(const extra of [{lastWarmSecond:500}, {deliverySeconds:[0,0]}, {target:'auto'}])
    assert.throws(()=>inputs({...rules,...extra},plan));
});

test('unknown bounds or absent observations cannot pass', () => {
  assert.deepEqual(inputs({...rules,cooldownSeconds:undefined},plan).missing,['cooldownSeconds']);
  assert.equal(decision([]).verdict,'INCOMPLETE');
  assert.equal(decision([{expected:'accepted',actual:'accepted'}],['history']).verdict,'INCOMPLETE');
  assert.equal(inputs(rules,{...plan,rollbackAt:70}).missing.length,1);
});

test('an unexpected grant, blanket denial and wrong rejection are distinct failures', () => {
  const result=decision([
    {expected:'expired',actual:'accepted'},
    {expected:'accepted',actual:'expired'},
    {expected:'expired',actual:'HTTP_431'}
  ],['other']);
  assert.deepEqual(result,{verdict:'BLOCKED',grants:1,denials:1,failures:3,missing:['other']});
});
