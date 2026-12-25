import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { advice, help } from '../site/library-help.mjs';

const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');
const text = await read('research/libraries/results.json'), {results, jwxWithStrictKeySetParsingOff:lenient} = JSON.parse(text);
const broke = side => results.filter(row=>row[side].result!=='KEEPS_WORKING');

test('the numbers on the page and in the notes are the measured ones', async()=>{
  const old = broke('twoYearsOld').length, now = broke('now').length;
  assert.match(await read('site/index.html'),new RegExp(`${old} of ${results.length} login libraries broke[^]*With the newest versions, ${now} still broke`));
  assert.match(await read('README.md'),new RegExp(`${old} of ${results.length}`));
  const notes = await read('research/libraries/README.md');
  for (const {name,now,twoYearsOld} of results) for (const {version} of [now,twoYearsOld]) assert.ok(notes.includes(name) && notes.includes(version),name+' '+version);
});

test('every result rests on a login that worked before, and none is unproven', ()=>{
  for (const {name,now,twoYearsOld} of results) for (const {result,newKeyLast,newKeyFirst,reason} of [now,twoYearsOld]) {
    const expected = newKeyLast && newKeyFirst ? 'KEEPS_WORKING' : newKeyLast || newKeyFirst ? 'DEPENDS_ON_ORDER' : 'LOCKS_OUT';
    assert.equal(result,expected,name);
    assert.equal(Boolean(reason),result!=='KEEPS_WORKING',name);
  }
  assert.doesNotMatch(text,/eyJ|"n":|"d":/);
});

test('the advice names only what kept working in the test', ()=>{
  assert.deepEqual(Object.keys(help).sort(),broke('now').map(({name})=>name).sort());
  for (const name of ['jose','PyJWT','joserfc']) assert.equal(results.find(row=>row.name===name).now.result,'KEEPS_WORKING');
  assert.equal(lenient.result,'KEEPS_WORKING');
  assert.ok(results.find(({name})=>name==='python-jose').now.newKeyLast);
  for (const row of results) assert.ok(advice(row));
  assert.match(advice(results.find(({name})=>name==='go-jose')),/^Update it\. Version 4\.1\.9/);
});
