import test from 'node:test';
import assert from 'node:assert/strict';
import demo from '../hosting/functions/demo.mjs';

const origin = 'https://demo.example';
function send(path, input, from=origin) {
  return demo(new Request(origin+path,{method:'POST',headers:{'content-type':'application/json',origin:from},body:JSON.stringify(input)}));
}
async function run(path,input) {
  const response = await send(path,input);
  assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/no-store/);
  const body = await response.text();
  assert.doesNotMatch(body,/eyJ[A-Za-z0-9_-]{10,}\.|PRIVATE KEY|"d":|"priv":|127\.0\.0\.1/);
  return body.trim().split('\n').map(line=>JSON.parse(line));
}

test('public check accepts only built-in fixtures and preset timing pairs',async ()=>{
  for (const input of [{url:'http://127.0.0.1/'},{sample:'breaks',claims:{}},{sample:'constructor'},
    {sample:'passes',url:'http://localhost/'},{sample:'passes',processes:2},{sample:'x'.repeat(260)}])
    assert.equal((await send('/api/check',input)).status,400);
  for (const input of [{cache:0,life:5},{cache:1,life:5,model:'custom'},{cache:1,life:5,list:[]}])
    assert.equal((await send('/api/test-plan',input)).status,400);
  for (const path of ['/api/own.json','/api/sample.html','/api/restart-sample','/api/state'])
    assert.equal((await send(path,{})).status,404);
  assert.equal((await send('/api/check',{sample:'passes'},'https://elsewhere.example')).status,403);
  assert.equal((await demo(new Request(origin+'/api/check'))).status,405);
});

test('public sample runs isolate visitors, return reports and actually restart the cached copy',async ()=>{
  const sample = id=>run('/api/check',{sample:id});
  const [good,bad] = await Promise.all([sample('passes'),sample('breaks')]);
  const quiet = await sample('quiet');
  assert.equal(good.at(-1).result.verdict,'READY');
  assert.equal(bad.at(-1).result.verdict,'NOT_READY');
  assert.equal(quiet.at(-1).result.verdict,'NOT_READY');
  assert.ok(quiet.some(e=>e.type==='restarted' && e.back));
  assert.notEqual(good[0].list[0],bad[0].list[0]);
  for (const events of [good,bad,quiet]) {
    const {result,html,text} = events.at(-1);
    assert.equal(result.checks.length,6);
    assert.ok(html.includes(result.name));
    assert.ok(text.headline.length);
  }
});

test('the hosted switch uses the real isolated model worker',async ()=>{
  const events = await run('/api/test-plan',{cache:10,life:30});
  assert.equal(events.filter(e=>e.type==='row').length,36);
  assert.deepEqual(events.at(-1).result.scenarios.map(s=>s.verdict),['HOLDS','BREAKS','BREAKS']);
});
