// Runs the forged logins against old and new releases of jsonwebtoken, to see if they find a fault that was real.
//   node research/attacks/run.mjs <folder with one folder per release, each with jsonwebtoken installed> > research/attacks/results.json
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..',import.meta.url)), folder = resolve(process.argv[2] ?? 'tmp/attacks'), results = [];
for (const version of ['4.1.0','4.2.1','4.2.2','9.0.3']) for (const keyForm of ['spki','pkcs1']) {
  const child = spawn(process.execPath,['cli.mjs','check-app','--json','--attacks','--accept','rsa','--url','http://127.0.0.1:3000/api/me','--start','node research/attacks/jsonwebtoken-app.mjs'],
    {cwd:root, env:{...process.env, MODULES:join(folder,version), KEY_FORM:keyForm}, stdio:['ignore','pipe','inherit']});
  let out = '';
  for await (const part of child.stdout) out += part;
  const {verdict,checks,attacks} = JSON.parse(out);
  // This release refuses normal RSA logins when it gets the key in this form, so there is nothing to attack.
  if (verdict==='SETUP') { results.push({version, keyForm, sixChecks:null, attacks:'NOT_TESTABLE', letIn:[]}); continue; }
  results.push({version, keyForm, sixChecks:checks.map(({result})=>result), attacks:attacks.verdict, letIn:attacks.checks.filter(({result})=>result==='fail').map(({id,attempts})=>({id, with:attempts.filter(({accepted})=>accepted).map(({how})=>how)}))});
}
console.log(JSON.stringify({version:1, library:'jsonwebtoken', date:new Date().toISOString().slice(0,10), node:process.version, results},null,1));
