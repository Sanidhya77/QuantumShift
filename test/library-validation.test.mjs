import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assess, compare, orders, recount, sample } from '../research/libraries/validation/score.mjs';

const data = file=>JSON.parse(readFileSync(new URL('../research/libraries/'+file,import.meta.url)));
const {results} = data('results.json');
const measured = data('validation/observations.json');
const raw = ()=>measured.rows.map(({name,year,version,cases})=>({
  reader:sample.find(([,label])=>label===name)[0],year,version,cases:structuredClone(cases)
}));

test('the repeat covers six specified readers, 11 distinct versions or pairs and both editions',()=>{
  const observations = raw();
  assert.equal(new Set(observations.map(r=>r.reader+' '+r.version)).size,11);
  const {summary,rows} = compare(observations,results);
  assert.deepEqual(summary,{observations:12,checks:72,matches:12,inconclusive:0,disagreements:0});
  assert.deepEqual(summary,measured.summary);
  assert.deepEqual(rows,measured.rows);
  assert.deepEqual(rows.filter(r=>r.year==='2024' && r.result!=='KEEPS_WORKING').map(r=>r.name).sort(),
    ['jwcrypto','node-jose','python-jose']);
  assert.doesNotMatch(JSON.stringify(measured),/eyJ|PRIVATE KEY|"pub":|"d":|"token":|127\.0\.0\.1/);
});

test('the RSA-only controls stand on their own even if the mixed list could not be read',()=>{
  const cells = measured.rows.flatMap(({cases})=>orders.map(order=>cases[order]));
  assert.ok(measured.rows.every(({cases})=>cases.rsaOnly.valid==='accepted' && cases.rsaOnly.comparison==='rejected'));
  assert.equal(cells.filter(c=>c.comparison==='rejected').length,26);
  assert.equal(cells.filter(c=>c.comparison==='unsupported-key').length,10);
  assert.equal(cells.filter(c=>c.valid==='accepted').length,28);
});

test('a failed baseline, accepted comparison or unknown answer cannot give a compatibility result',()=>{
  const good = raw().find(r=>r.reader==='jose').cases;
  for (const order of orders) for (const [kind,value] of [['valid','inconclusive'],['comparison','inconclusive'],['comparison','accepted']]) {
    const cases = structuredClone(good);
    cases[order][kind] = value;
    assert.equal(assess(cases),'NOT_PROVEN');
  }
  good.rsaOnly.comparison = 'unsupported-key';
  assert.equal(assess(good),'NOT_PROVEN');
  good.rsaOnly = {valid:'rejected',comparison:'rejected'};
  assert.equal(assess(good),'NOT_PROVEN');
});

test('reversing the direction of an order effect counts as disagreement even if the class matches',()=>{
  const rows = raw();
  const {cases} = rows.find(row=>row.reader==='python-jose');
  [cases.newKeyFirst,cases.newKeyLast] = [cases.newKeyLast,cases.newKeyFirst];
  assert.equal(assess(cases),'DEPENDS_ON_ORDER');
  assert.equal(compare(rows,results).summary.disagreements,1);
  cases.newKeyFirst.valid = 'inconclusive';
  assert.equal(compare(rows,results).summary.inconclusive,1);
});

test('no omitted, duplicated, unpinned or unstructured measurements can enter the score',()=>{
  const rows = raw();
  assert.throws(()=>compare(rows.slice(1),results));
  assert.throws(()=>compare([...rows,rows[0]],results));
  const changed = raw();
  changed[0].version = 'unmeasured';
  assert.throws(()=>compare(changed,results));
  delete rows[1].cases.newKeyLast;
  assert.throws(()=>compare(rows,results));
  const other = raw();
  other[0].cases.rsaOnly.diagnostic = 'unexpected text';
  assert.throws(()=>compare(other,results));
});

test('the two 27-reader recounts are separate from the fresh sample',()=>{
  const counts = {'2024':recount(results,'twoYearsOld'),'2026':recount(results,'now')};
  assert.deepEqual(counts,measured.archivedCounts);
  assert.deepEqual(counts['2024'],{LOCKS_OUT:10,DEPENDS_ON_ORDER:2,KEEPS_WORKING:15});
  assert.deepEqual(counts['2026'],{LOCKS_OUT:3,DEPENDS_ON_ORDER:1,KEEPS_WORKING:23});
  const bad = structuredClone(results);
  bad[0].now.newKeyFirst = !bad[0].now.newKeyFirst;
  assert.throws(()=>recount(bad,'now'));
  assert.throws(()=>recount(bad.slice(1),'twoYearsOld'));
});
