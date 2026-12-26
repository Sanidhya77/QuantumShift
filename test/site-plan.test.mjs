import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheTimes, clock, clockText, duration, loginTimes, markdown, minuteAt, moments, outcome, placeOf, signAt, stateAt, steps } from '../site/plan.mjs';

test('invalid logins accepted by the model fail the wall and the saved plan', ()=>{
  const row = {id:'plan',refused:0,logins:20,wronglyAccepted:1,verdict:'BREAKS'};
  const result = {cache:10,life:30,at:'2026-12-26',scenarios:[row]};
  assert.equal(outcome(row)[0],'no');
  assert.match(markdown(10,30,result),/1 invalid login accepted/);
});

test('the saved plan never attaches results from other timings', ()=>{
  const result = {cache:10,life:30,at:'2026-12-26',scenarios:[]};
  assert.doesNotMatch(markdown(10,15,result),/Test of this plan/);
});

const every = cacheTimes.flatMap(cache=>loginTimes.map(life=>[cache,life]));

test('each moment follows from the two times', ()=>{
  assert.deepEqual(moments(10,30),{add:0,sign:10,remove:40,clean:50});
  assert.deepEqual(moments(1,5),{add:0,sign:1,remove:6,clean:7});
  assert.deepEqual(moments(1440,10080),{add:0,sign:1440,remove:11520,clean:12960});
});

test('no RSA login outlives the RSA key, and no app meets an unknown new key', ()=>{
  for (const [cache,life] of every) {
    const {sign,remove,clean} = moments(cache,life);
    // An app that fetched the list just before step 1 has dropped it by the switch.
    assert.ok(0+cache<=sign);
    // The last RSA login is signed just before the switch.
    assert.ok(sign+life<=remove);
    assert.equal(stateAt(cache,life,sign-0.01).signer,'rsa');
    assert.equal(stateAt(cache,life,sign).signer,'pq');
    assert.equal(stateAt(cache,life,remove-0.01).stage,2);
    assert.equal(stateAt(cache,life,remove).stage,3);
    // An app that fetched the list just before step 3 still trusts the old key until then.
    assert.equal(stateAt(cache,life,remove-0.01).fakes,'work');
    assert.equal(stateAt(cache,life,clean-0.01).fakes,'ending');
    assert.equal(stateAt(cache,life,clean).fakes,'refused');
  }
  assert.equal(stateAt(10,30,-1).stage,0);
});

test('the drawing and the clock agree at the shortest and longest times', ()=>{
  for (const [cache,life] of every) {
    const {sign,remove,clean} = moments(cache,life);
    for (const [minute,place] of [[0,12],[sign,signAt(cache,life)],[remove,80],[clean,96]]) assert.ok(Math.abs(placeOf(cache,life,minute)-place)<1e-9);
    let before = -Infinity;
    for (let place=0;place<=100;place+=0.5) {
      const minute = minuteAt(cache,life,place);
      assert.ok(minute>before);
      assert.ok(Math.abs(placeOf(cache,life,minute)-place)<1e-6);
      before = minute;
    }
  }
});

test('times are written so people can read them', ()=>{
  assert.equal(duration(5),'5 min');
  assert.equal(duration(60),'1 hour');
  assert.equal(duration(90),'1 hour 30 min');
  assert.equal(duration(1440),'1 day');
  assert.equal(duration(11520),'8 days');
  assert.equal(clockText(0),'10:00');
  assert.equal(clockText(1440),'10:00 on day 2');
  assert.deepEqual(clock(13*60+59),{time:'23:59',day:''});
  assert.deepEqual(clock(14*60),{time:'00:00',day:'day 2'});
});

test('the saved plan has the same times, and says it is an estimate', ()=>{
  const text = markdown(10,30);
  assert.match(text,/estimate/);
  assert.match(text,/has not tested/);
  assert.match(text,/Step 2: Sign with the new key\n\nWhen: 10 min after step 1/);
  assert.match(text,/Step 3: Remove the RSA key\n\nWhen: 40 min after step 1/);
  assert.match(text,/Until 50 min after step 1/);
  assert.equal(steps(10,30).length,3);
});

test('a saved plan shows its test, and says that the test did not cover the owner\'s apps', ()=>{
  const scenario = (id,refused) => ({id,logins:2412,refused,from:refused ? 10 : null,to:refused ? 19.6 : null});
  const test = {at:'2026-12-24T04:42:21.225Z',cache:10,life:30,scenarios:[scenario('plan',0),scenario('longer',54),scenario('nowait',612)]};
  assert.doesNotMatch(markdown(10,30),/Test of this plan/);
  const text = markdown(10,30,test);
  assert.match(text,/Tested on 2026-12-24 with twelve model apps.*did not test your own apps/);
  assert.match(text,/As planned: none of 2,412 logins was refused/);
  assert.match(text,/remember the key list for 20 min: 54 of 2,412 logins were refused/);
  assert.match(text,/has not tested these times on your setup/);
  assert.deepEqual(outcome(scenario('plan',0)),['ok','No login was refused','2,412 logins tested']);
  assert.deepEqual(outcome(scenario('longer',54)),['no','54 logins refused','From 10:10 to 10:19, out of 2,412 tested']);
});
