import test from 'node:test';
import assert from 'node:assert/strict';
import { addCommits, readSession } from '../challenge/codex-usage.mjs';

const line = (minute,type,payload) => JSON.stringify({timestamp:`2026-12-18T05:${minute}:00.000Z`, type, payload});
const session = [
  line('00','event_msg',{type:'task_started'}),
  line('01','turn_context',{cwd:'C:\\Users\\someone\\MyProject', model:'model-a', effort:'high', user_instructions:'SECRET-TEXT'}),
  line('02','response_item',{type:'message', content:[{text:'SECRET-TEXT'}]}),
  line('03','response_item',{type:'function_call', name:'exec', arguments:'SECRET-TEXT'}),
  'not json',
  line('10','event_msg',{type:'task_complete', last_agent_message:'SECRET-TEXT'}),
  line('20','event_msg',{type:'task_started'}),
  line('21','turn_context',{cwd:'/home/someone/other', model:'model-b', effort:'low'}),
  line('29','event_msg',{type:'task_complete'}),
  line('30','event_msg',{type:'task_started'}),
  line('31','turn_context',{cwd:'/home/someone/myproject', model:'model-b'})
];

test('settings come from the session file, other projects are left out and no text is copied', async()=>{
  const requests = await readSession(session,'myproject');
  assert.deepEqual(requests, [
    {start:'2026-12-18T05:00:00Z', end:'2026-12-18T05:10:00Z', settings:[{model:'model-a',effort:'high'}], toolCalls:1},
    {start:'2026-12-18T05:30:00Z', end:null, settings:[{model:'model-b',effort:'unknown'}], toolCalls:0}
  ]);
  assert.doesNotMatch(JSON.stringify(requests),/SECRET|someone/);
});

test('a commit is counted only when a request was running', async()=>{
  const {requests,otherCommits} = addCommits(await readSession(session,'myproject'),[
    {id:'aaa',at:'2026-12-18T10:35:00+05:30'}, {id:'bbb',at:'2026-12-18T05:15:00Z'}
  ]);
  assert.deepEqual(requests.map(({commits})=>commits),[['aaa'],[]]);
  assert.deepEqual(otherCommits,['bbb']);
});
