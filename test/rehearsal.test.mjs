import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { cacheTimes, loginTimes, moments } from '../site/plan.mjs';
import { columns, readTimes, rehearse, scenarios } from '../src/plan/rehearsal.mjs';

async function run(options) {
  const list = [];
  for await (const event of rehearse(options)) list.push(event);
  return list;
}
const summary = (list,id) => list.find(event=>event.type==='scenario' && event.id===id);

test('a reader refreshing at retirement can lose the last valid login for one second', async ()=>{
  const cache = 10, life = 5, remove = 898/60;
  // Issued at second 599, valid through 898. The key is removed at 898.
  const events = await run({cache,life,list:[{id:'plan',cache,sign:10,remove}]});
  assert.equal(summary(events,'plan').verdict,'BREAKS');
  assert.equal(summary(events,'plan').from,remove);
  assert.equal(summary(events,'plan').to,remove);
  assert.equal(events.at(-1).result.verdict,'BREAKS');
});

test('a delayed switch cannot disappear beyond the chart and pass', async ()=>{
  const events = await run({cache:1,life:5,list:[{id:'plan',cache:1,sign:10,remove:10}]});
  assert.equal(events.at(-1).result.verdict,'BREAKS');
  assert.equal(summary(events,'plan').from,10);
});

test('a passing comparison cannot stand in for a broken plan', async ()=>{
  const [plan,,broken] = scenarios(1,5);
  const events = await run({cache:1,life:5,list:[{...plan,id:'comparison'},{...broken,id:'plan'}]});
  assert.equal(summary(events,'plan').verdict,'BREAKS');
  assert.equal(events.at(-1).result.verdict,'BREAKS');
});

test('the columns meet at every moment of the plan, and leave no gap', ()=>{
  for (const cache of cacheTimes) for (const life of loginTimes) {
    const list = columns(cache,life), {sign,remove,clean} = moments(cache,life), starts = new Set(list.map(({from})=>from));
    for (const minute of [0,sign,remove,clean]) assert.ok(starts.has(minute*60),cache+' '+life+' '+minute);
    list.forEach((column,i)=>{ assert.ok(column.to>column.from); if (i) assert.equal(column.from,list[i-1].to); });
    assert.equal(list.length,50);
  }
});

test('the apps include the two that remember an old list the longest', ()=>{
  for (const cache of cacheTimes) for (const life of loginTimes) {
    const {remove} = moments(cache,life), times = readTimes(cache*60,remove*60);
    assert.equal(new Set(times).size,12,cache+' '+life);
    assert.ok(times.every(time=>time>-cache*60 && time<=0));
    // One reads the list one second before the new key is added, and one a second before the RSA key is removed.
    assert.ok(times.includes(-1));
    assert.ok(times.some(time=>(remove*60-1-time)%(cache*60)===0));
  }
});

test('the plan holds, one long memory breaks it, and no waiting breaks it too', async ()=>{
  const list = await run({cache:10,life:30});
  assert.deepEqual(list.map(({type})=>type).filter((type,i,all)=>type!==all[i-1]),['begin','row','scenario','row','scenario','row','scenario','done']);
  assert.equal(list.filter(({type})=>type==='row').length,36);
  const plan = summary(list,'plan'), longer = summary(list,'longer'), nowait = summary(list,'nowait');
  assert.equal(plan.verdict,'HOLDS');
  assert.equal(plan.refused,0);
  assert.equal(plan.wronglyAccepted,0);
  assert.ok(plan.logins>2000);
  assert.equal(plan.fakesEnd,50);
  // An app that remembers for 20 minutes does not know the new key between minute 10 and minute 20.
  assert.equal(longer.verdict,'BREAKS');
  assert.ok(longer.refused>0);
  assert.equal(longer.from,10);
  assert.ok(longer.to>19.5 && longer.to<20);
  assert.equal(nowait.verdict,'BREAKS');
  assert.equal(nowait.from,0);
  assert.ok(nowait.refused>longer.refused);
  assert.equal(list.at(-1).result.verdict,'HOLDS');
  assert.doesNotMatch(JSON.stringify(list),/eyJ|"d"|"priv"|"n":/);
});

test('the plan holds at the shortest and longest times', async ()=>{
  for (const cache of [cacheTimes[0],cacheTimes.at(-1)]) for (const life of [loginTimes[0],loginTimes.at(-1)]) {
    const [plan] = scenarios(cache,life), end = (await run({cache,life,list:[plan]})).find(({type})=>type==='scenario');
    assert.equal(end.verdict,'HOLDS',cache+' '+life);
    assert.equal(end.fakesEnd,moments(cache,life).clean);
  }
});

test('one second too early is caught, at the switch and at the end', async ()=>{
  const [plan] = scenarios(10,30), second = 1/60;
  const early = async change => (await run({cache:10,life:30,list:[{...plan,...change}]})).find(({type})=>type==='scenario');
  const signedEarly = await early({sign:10-2*second});
  assert.equal(signedEarly.verdict,'BREAKS');
  const removedEarly = await early({remove:40-second*60});
  assert.equal(removedEarly.verdict,'BREAKS');
  assert.ok(removedEarly.from<40);
});

test('a stopped test ends without a result', async ()=>{
  const stop = new AbortController(), list = [];
  for await (const event of rehearse({cache:10,life:30,signal:stop.signal})) { list.push(event.type); if (event.type==='row') stop.abort(); }
  assert.ok(!list.includes('done'));
});

test('a slow reader misses no app', async()=>{
  let rows = 0;
  for await (const event of rehearse({cache:5, life:15, list:scenarios(5,15).slice(0,1)})) if (event.type==='row') { rows++; if (rows===1) await sleep(1500); }
  assert.equal(rows, 12);
});
