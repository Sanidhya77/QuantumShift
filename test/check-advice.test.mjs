import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, verdict, logins } from '../src/check/decide.mjs';
import { explain, setupHelp } from '../src/check/advice.mjs';

const answer = status => status===null ? {status,problem:'closed'} : {status};
function resultFor(statuses, mode='both') {
  const after = answer(statuses[1]);
  const checks = logins.map(({id},i)=>({id, status:statuses[i], keys:i?['rsa-1','pq-1']:['rsa-1'], ...judge(id, answer(statuses[i]), mode, after)}));
  return {mode, checks, verdict:verdict(checks), setup:null};
}

test('the report leads with the most urgent failure', ()=>{
  for (const [statuses, mode, focus, headline] of [
    [[200,401,401,401,401,401],'both','after',/stops everyone logging in/],
    [[200,500,500,500,401,401],'both','after',/makes the app fail/],
    [[200,200,401,200,401,401],'both','quantum',/cannot accept quantum-safe logins yet/],
    [[200,200,431,431,401,401],'both','larger',/too big/],
    [[200,200,400,400,401,401],'both','larger',/too big/],
    [[200,200,null,null,401,401],'both','larger',/too big/],
    [[200,200,200,200,200,401],'both','expired',/accepts expired logins/],
    [[200,200,401,200,200,200],'both','fake',/accepts fake logins/],
    [[200,200,200,200,401,401],'rsa','quantum',/already accepts/],
    // An error is not the same as letting someone in.
    [[200,200,200,200,401,500],'both','fake',/fails on a login that it should refuse/],
    [[200,null,null,null,null,null],'both','after',/makes the app fail/]
  ]) {
    const result = resultFor(statuses,mode), text = explain(result);
    assert.equal(result.verdict,'NOT_READY');
    assert.equal(text.focus, focus, statuses.join());
    assert.match(text.headline, headline);
    assert.ok(text.cause && text.steps.length===3);
  }
});

test('passing and unproven results never offer a fix or claim security', ()=>{
  const ready = explain(resultFor([200,200,200,200,401,401]));
  assert.match(ready.headline,/ready for the new key/);
  assert.equal(ready.steps.length,0);
  assert.match(explain(resultFor([200,200,401,200,401,401],'rsa')).headline,/does not break/);
  const old = {mode:'both', verdict:'NOT_PROVEN', setup:null, checks:logins.map(({id},i)=>i?{id,status:null,meaning:null,result:'unproven',reason:'OLD_LIST'}:{id,status:200,meaning:'accepted',result:'pass'})};
  assert.match(explain(old).headline,/has not read the new key list/);
  const kept = {...old, checks:old.checks.map(check=>check.reason?{...check,reason:'NOT_USED'}:check)};
  assert.match(explain(kept).headline,/does not use it/);
  const all = JSON.stringify([ready,explain(old),explain(kept)]);
  assert.doesNotMatch(all,/\bsecure\b|production|quantum-proof|guarantee/i);
});

test('every check has an explanation for each result it can have', ()=>{
  for (const mode of ['both','rsa']) for (const status of [200,302,400,401,403,404,422,429,431,500,null]) for (const base of [200,401,500]) {
    const result = resultFor([200,base,status,status,status,status],mode);
    for (const {title,text,next} of explain(result).checks) assert.ok(title && text && next && !/undefined|null/.test(title+text+next), JSON.stringify([mode,status,base,title,text,next]));
  }
  for (const code of ['OFFLINE','OPEN','NOT_FOUND','ANSWER','KEYS_NOT_READ','LOGIN_REFUSED']) {
    const help = setupHelp({code,status:404});
    assert.ok(help.title && help.text);
  }
});

test('an unexpected status can never turn into a pass', ()=>{
  for (const status of [100,304,404,405,408,418,429,500,502,503,504,null])
    for (const mode of ['both','rsa']) for (const {id} of logins)
      assert.notEqual(judge(id, answer(status), mode, answer(200)).result, 'pass', id+status);
  // The padded login matches a broken baseline, which still proves nothing.
  assert.equal(judge('larger', answer(500), 'both', answer(500)).result, 'fail');
});
