import test from 'node:test';
import assert from 'node:assert/strict';
import { selected, describe } from './replay.mjs';

test('the selected migration plan satisfies the exported owner contract', async ()=>{
  const result=await selected(process.env.QS_PLAN);
  assert.equal(result.verdict,'READY',describe(result));
});
