// Starts the person's own app with the test settings, and restarts it when the run asks for it.
// The command comes from the person's terminal only. The site has no way to reach this file.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { send } from './target.mjs';

const windows = process.platform==='win32';
const names = {JWKS_URL:'{keys}', JWKS_URI:'{keys}', ISSUER:'{issuer}', AUDIENCE:'{audience}'};

// "OIDC_KEYS={keys}" gives the app the key address under the name that it expects.
export function environment(pairs, {jwksUrl, issuer, audience}) {
  const values = {keys:jwksUrl, issuer, audience}, env = {};
  for (const pair of [...Object.entries(names).map(([name,value])=>name+'='+value), ...pairs]) {
    const [, name, value] = /^([A-Za-z_][\w.-]*)=(.*)$/s.exec(pair) ?? [];
    if (!name) throw Error('Write settings as NAME=value, such as OIDC_KEYS={keys}.');
    env[name] = value.replace(/\{(keys|issuer|audience)\}/g,(_,key)=>values[key]);
  }
  return env;
}

export function manage({command, stopCommand, env, target, limit=60000, output=process.stderr}) {
  let child = null;
  const over = () => !child || child.exitCode!==null || child.signalCode!==null;
  const taken = async () => (await send(target,undefined,{timeout:2000})).problem!=='offline';
  // Docker opens the port before the app inside is up and drops the connection, so only a real answer counts.
  const answers = async () => (await send(target,undefined,{timeout:2000})).status!==null;
  const run = line => spawn(line,{shell:true, detached:!windows, windowsHide:true, env:{...process.env,...env}, stdio:['ignore','pipe','pipe']});
  const show = one => { for (const stream of [one.stdout,one.stderr]) stream.on('data',data=>output.write(data)); };

  // Returns false if the app ended or never answered.
  async function start() {
    if (await taken()) throw Error('Something already answers at '+target.origin+'. Stop it first, so that QuantumShift tests the app it starts.');
    child = run(command);
    show(child);
    child.on('error',()=>{});
    const end = performance.now()+limit;
    while (performance.now()<end) {
      if (await answers()) return true;
      // "docker run -d" and similar commands end at once and leave the app running.
      if (over() && child.exitCode!==0) return false;
      await sleep(200);
    }
    return false;
  }
  function kill(signal) {
    if (over() && windows) return;
    // The whole group, because the command often starts the real app as a child.
    if (windows) spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true}).on('error',()=>{});
    else try { process.kill(-child.pid,signal); } catch { /* It has already ended. */ }
  }
  async function stop() {
    if (!child) return;
    if (stopCommand) { const one = run(stopCommand); show(one); await Promise.race([once(one,'close').catch(()=>{}),sleep(limit,undefined,{ref:false})]); }
    kill('SIGTERM');
    const end = performance.now()+10000;
    let forced = false;
    while (!over() || await taken()) {
      if (!forced && performance.now()>end-5000) { forced = true; kill('SIGKILL'); }
      if (performance.now()>end) throw Error('Your app is still running at '+target.origin+'. If it runs in the background, add --stop with the command that stops it.');
      await sleep(100);
    }
    child = null;
  }
  return {start, stop, kill:()=>child && kill('SIGKILL'), async restart() { await stop(); return start(); }};
}
