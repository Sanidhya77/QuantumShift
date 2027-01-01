import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import * as strict from '../examples/apps/strict.mjs';
import * as both from '../examples/apps/both.mjs';

const root = fileURLToPath(new URL('..',import.meta.url));
async function freePort() {
  const server = createServer().listen(0,'127.0.0.1');
  await once(server,'listening');
  const {port} = server.address();
  server.close(); await once(server,'close');
  return port;
}
async function cli(...args) {
  const child = spawn(process.execPath,['cli.mjs','check-app',...args],{cwd:root});
  let out = '', err = '';
  child.stdout.on('data',data=>out+=data); child.stderr.on('data',data=>err+=data);
  const [code] = await once(child,'close');
  return {code,out,err};
}
async function sample(t, app) {
  const port = await freePort(), origin = 'http://127.0.0.1:'+port;
  const {url,close} = await app.start({port:0,jwksUrl:origin+'/keys',issuer:origin,audience:'my-app'});
  t.after(close);
  return ['--url',url,'--issuer-port',String(port)];
}

test('exit 0 for a ready app', async t=>{
  const {code,out} = await cli(...await sample(t,both));
  assert.equal(code,0);
  assert.match(out,/Ready\. This app is ready for the new key/);
});

test('exit 2 for an app that breaks, with the cause and three steps', async t=>{
  const args = await sample(t,strict);
  const {code,out} = await cli(...args);
  assert.equal(code,2);
  assert.match(out,/Failed\s+RSA login, after the new key\s+401/);
  assert.match(out,/Not ready\. Adding the new key stops everyone logging in/);
  assert.match(out,/1\. Update the login library/);
  const json = await cli(...args,'--accept','rsa','--json');
  assert.equal(json.code,2);
  const result = JSON.parse(json.out);
  assert.deepEqual(result.checks.map(c=>c.result),['pass','fail','unproven','pass','unproven','unproven']);
  assert.doesNotMatch(json.out,/eyJ/);
});

test('exit 1 when the check cannot run', async ()=>{
  const port = String(await freePort()), closed = 'http://localhost:'+await freePort()+'/';
  const offline = await cli('--url',closed,'--issuer-port',port);
  assert.equal(offline.code,1);
  assert.match(offline.out,/No app answered at this address/);
  for (const [args,message] of [[[],/Add --url/],[['--url','https://example.com/'],/on this computer/],[['--url',closed,'--accept','maybe'],/both or rsa/],
    [['--url',closed,'--claims','{"iss":"x"}'],/cannot replace iss/],[['--url',closed,'--claims','nope'],/one JSON object/],[['--url',closed,'--issuer-port','99999'],/port number/],[['--url',closed,'--login-length','x'],/0 to 8000/],[['--url',closed,'--login-length',''],/0 to 8000/],[['--wrong'],/--help/],[['--url',closed,'--alg','HS256'],/not supported/],[['--url',closed,'--cookie','a b'],/cookie name/],
    [['--url',closed,'--cookie','a','--header','b'],/not both/],[['--url',closed,'--processes','0'],/1 to 32/],[['--url',closed,'--stop','x'],/only work with --start/],[['--url',closed,'--start','x','--env','{keys}'],/NAME=value/]]) {
    const {code,err} = await cli(...args);
    assert.equal(code,1);
    assert.match(err,message);
  }
});
