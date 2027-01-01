// Public API. Each request owns its listeners, signer, verifier and report.
// Never route public requests to the local server or accept an app address.
import { resolve } from 'node:path';
import { createIssuer } from '../../src/check/issuer.mjs';
import { checkApp } from '../../src/check/run.mjs';
import { parseTarget } from '../../src/check/target.mjs';
import { explain, explainAttacks } from '../../src/check/advice.mjs';
import { reportPage } from '../../src/check/report.mjs';
import { examine } from '../../src/key/examine.mjs';
import { rehearse } from '../../src/plan/rehearsal.mjs';
import { cacheTimes, loginTimes } from '../../site/plan.mjs';
import { start as strict } from '../../examples/apps/strict.mjs';
import { start as both } from '../../examples/apps/both.mjs';
import { start as cached } from '../../examples/apps/keeps-old.mjs';
import { start as fooled } from '../../examples/apps/easy-to-fool.mjs';
// Imported, not read from disk, so that the host's bundler packs them.
import weakKey from '../../examples/keys/weak-close-primes.jwks.json' with { type: 'json' };
import safeKey from '../../examples/keys/ml-dsa-44.jwk.json' with { type: 'json' };

export const config = {
  path: '/api/*',
  rateLimit: {action:'rate_limit', windowLimit: 12, windowSize: 60, aggregateBy: ['ip','domain']}
};
const samples = new Map([
  ['breaks',['Report service (sample)',strict]],
  ['passes',['Updated app (sample)',both]],
  ['quiet',['Billing app (sample)',cached]],
  ['fooled',['Old login service (sample)',fooled]]
]);
// Samples that also receive the eight forged logins after the six checks.
const withAttacks = new Set(['fooled']);
// Public sample keys, examined on the server because the bytes travel with the site.
// A visitor's own key is never sent here: the page offers the local edition for that.
const sampleKeys = new Map([
  ['weak',JSON.stringify(weakKey)],
  ['pq',JSON.stringify(safeKey)]
]);
const headers = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const error = (status,message)=>Response.json({error:message},{status,headers});

async function sampleEvents(id,signal) {
  const [name,start] = samples.get(id);
  const issuer = await createIssuer({port:0,loopbackOnly:true});
  let app;
  try {
    const launch = port=>start({...issuer.settings,port,host:'127.0.0.1'});
    app = await launch(0);
    const target = parseTarget(app.url);
    const restart = async ()=>{
      const previous = app;
      app = null;
      await previous.close();
      app = await launch(Number(target.port));
      return true;
    };
    const events = [];
    for await (const event of checkApp({target,issuer,signal,wait:{every:150,limit:1800},
      attack:withAttacks.has(id), restart:id==='quiet' ? restart : undefined})) {
      if (event.type==='done') {
        if (event.result.verdict==='SETUP') throw Error('Sample setup');
        event.result.name = name;
        event.text = {...explain(event.result), ...(event.result.attacks && {attacks:explainAttacks(event.result.attacks)})};
        event.html = reportPage(event.result);
      }
      events.push(event);
    }
    return events;
  } finally {
    try { await app?.close(); } finally { await issuer.close(); }
  }
}

async function planEvents({cache,life},signal) {
  // The bundled function runs in a different directory from its worker.
  const model = resolve('src/plan/model.mjs');
  const events = [];
  for await (const event of rehearse({cache,life,signal,model})) events.push(event);
  return events;
}

async function inputOf(req) {
  if (!req.body || Number(req.headers.get('content-length'))>256) return null;
  const reader = req.body.getReader();
  let text = '';
  const decoder = new TextDecoder();
  let size = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    if ((size+=value.byteLength)>256) { await reader.cancel(); return null; }
    text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}

let running = 0;
export default async function handler(request) {
  const url = new URL(request.url);
  const check = url.pathname==='/api/check';
  const examineReq = url.pathname==='/api/examine-key';
  if (url.search || (!check && !examineReq && url.pathname!=='/api/test-plan')) return error(404,'Unknown route.');
  if (request.method!=='POST') return error(405,'POST required.');
  if (request.headers.get('origin')!==url.origin) return error(403,'Open the demo on its own site.');
  if (request.headers.get('content-type')?.split(';')[0]!=='application/json') return error(415,'Expected JSON.');
  const body = await inputOf(request).catch(()=>null);
  // The key examine takes only a built-in sample id. A visitor's own key is never sent here.
  if (examineReq) {
    if (!body || Array.isArray(body) || typeof body!=='object' || Object.keys(body).length!==1 || !sampleKeys.has(body.sample))
      return error(400,'Choose a sample key.');
    try { return Response.json(examine(sampleKeys.get(body.sample)),{headers}); }
    catch { return error(503,'The sample key could not be read.'); }
  }
  if (!body || Array.isArray(body) || typeof body!=='object' || (check
      ? Object.keys(body).length!==1 || !samples.has(body.sample)
      : Object.keys(body).length!==2 || !cacheTimes.includes(body.cache) || !loginTimes.includes(body.life)))
    return error(400,'Choose a sample app or two supported plan times.');
  if (running>=2) return error(429,'Two demos are running. Try again shortly.');
  running++;
  try {
    const signal = AbortSignal.any([request.signal,AbortSignal.timeout(45000)]);
    const events = await (check ? sampleEvents(body.sample,signal) : planEvents(body,signal));
    if (events.at(-1)?.type!=='done') return error(503,'The demo stopped early. Try again.');
    return new Response(events.map(event=>JSON.stringify(event)+'\n').join(''),
      {headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8'}});
  } catch {
    return error(503,'The demo could not finish. Retry or run the local edition.');
  } finally { running--; }
}
