// The QuantumShift site: Home, Check, Fix and Switch. Runs on this computer only.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { protect, readJson, sameOrigin } from './local-http.mjs';
import { containerHost, createIssuer } from './check/issuer.mjs';
import { carrier, parseTarget } from './check/target.mjs';
import { longestLength, newSigners, signers, usualLength, usualNew } from './check/decide.mjs';
import { checkApp } from './check/run.mjs';
import { explain, explainAttacks, explainUnknown, setupHelp } from './check/advice.mjs';
import { reportPage } from './check/report.mjs';
import { examine } from './key/examine.mjs';
import { rehearse } from './plan/rehearsal.mjs';
import { cacheTimes, loginTimes } from '../site/plan.mjs';
import { start as strict } from '../examples/apps/strict.mjs';
import { start as both } from '../examples/apps/both.mjs';
import { start as keepsOld } from '../examples/apps/keeps-old.mjs';

const types = {html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8',svg:'image/svg+xml',png:'image/png',json:'application/json',woff2:'font/woff2'};
const files = new Map([['/','index.html'], ...['style.css','app.mjs','dom.mjs','store.mjs','motion.mjs','scenes.mjs','keys.mjs','home.mjs','libraries.mjs','library-help.mjs','story.mjs','iso.mjs','gl.mjs','blocks.mjs','film.mjs','squares.mjs','pictures.mjs','check.mjs','fix.mjs','switch.mjs','key.mjs','docs.mjs','plan.mjs','trial.mjs','mark.svg','og-image.png','archivo.woff2','jetbrains-mono.woff2'].map(name=>['/'+name,name]), ['/decide.mjs','../src/check/decide.mjs'], ['/packages.mjs','packages.mjs'], ['/releases.json','../research/libraries/releases.json'], ['/libraries.json','../research/libraries/results.json'], ['/samples/weak-rsa.json','../examples/keys/weak-close-primes.jwks.json'], ['/samples/ml-dsa.json','../examples/keys/ml-dsa-44.jwk.json']]);
const samples = {breaks:{name:'Report service (sample)',start:strict}, passes:{name:'Updated app (sample)',start:both}, quiet:{name:'Billing app (sample)',start:keepsOld}};
// The attack list travels with the text, so the page needs no copy of the wording.
const inWords = result => ({...explain(result), ...(result.attacks && {attacks:explainAttacks(result.attacks)}), ...(result.unknown && {unknown:explainUnknown(result)})});
const line = z.string().trim().min(1).max(60).regex(/^[^\p{Cc}]*$/u);
const request = z.strictObject({
  name:line, mode:z.enum(['both','rsa']), audience:z.string().trim().min(1).max(200).regex(/^[^\p{Cc}]*$/u),
  claims:z.record(z.string(),z.unknown()), type:z.enum(['JWT','at+jwt']), url:z.string().max(2048).optional(), sample:z.enum(['breaks','passes','quiet']).optional(),
  alg:z.enum(Object.keys(signers)).default('RS256'), newAlg:z.enum(Object.keys(newSigners)).default(usualNew), loginLength:z.number().int().min(0).max(longestLength).default(usualLength), subject:z.string().trim().max(200).regex(/^[^\p{Cc}]*$/u).default(''), container:z.boolean().default(false), attack:z.boolean().default(false), unknownKeys:z.boolean().default(false),
  processes:z.number().int().min(1).max(32).default(1), cookie:z.string().max(100).default(''), header:z.string().max(100).default('')
}).refine(value=>Boolean(value.url)!==Boolean(value.sample));

const planTimes = z.strictObject({cache:z.literal(cacheTimes), life:z.literal(loginTimes)});

export async function listen({port=0, issuerPort=4310, wait}={}) {
  const issuer = await createIssuer({port:issuerPort});
  const running = new Map();
  const latest = {own:null, sample:null};
  let busy = null, testing = null;

  async function sampleAddress(key, audience) {
    const {jwksUrl, issuer:name} = issuer.settings, id = key+' '+audience;
    if (!running.has(id)) {
      for (const [old,app] of running) { running.delete(old); await app.close(); }
      const start = port => samples[key].start({port, jwksUrl, issuer:name, audience});
      running.set(id, Object.assign(await start(0),{start}));
    }
    return running.get(id).url;
  }
  // Closes the sample and starts it again at the same address, with nothing remembered.
  async function restartSample() {
    const [[id,app]] = running;
    running.delete(id);
    await app.close();
    running.set(id, Object.assign(await app.start(Number(new URL(app.url).port)),{start:app.start}));
  }
  const state = () => {
    const {port} = issuer.settings;
    const saved = result => result && {result, text:inWords(result)};
    return {settings:{port, containerHost}, busy:Boolean(busy), own:saved(latest.own), sample:saved(latest.sample)};
  };

  async function runCheck(req, res, input, fail) {
    const stop = new AbortController();
    busy = stop;
    // Closing or reloading the page stops the run.
    res.on('close',()=>stop.abort());
    try {
      try { await issuer.configure(input); } catch (error) { return fail(400,error.message); }
      const target = parseTarget(input.sample ? await sampleAddress(input.sample,input.audience) : input.url);
      latest[input.sample ? 'sample' : 'own'] = null;
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'});
      for await (const event of checkApp({target, issuer, mode:input.mode, carry:carrier(input), processes:input.processes, attack:input.attack, unknownKeys:input.unknownKeys, signal:stop.signal, wait:wait ?? (input.sample ? {every:1000,limit:90000} : undefined)})) {
        if (event.type==='done') {
          event.result.name = input.sample ? samples[input.sample].name : input.name;
          if (event.result.verdict==='SETUP') event.help = setupHelp(event.result.setup);
          else { latest[input.sample ? 'sample' : 'own'] = event.result; event.text = inWords(event.result); }
        }
        if (!res.destroyed) res.write(JSON.stringify(event)+'\n');
      }
      res.end();
    } finally { busy = null; }
  }

  async function runPlan(res, input) {
    const stop = new AbortController();
    testing = stop;
    res.on('close',()=>stop.abort());
    try {
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'});
      for await (const event of rehearse({...input, signal:stop.signal})) if (!res.destroyed) res.write(JSON.stringify(event)+'\n');
      res.end();
    } finally { testing = null; }
  }

  const server = createServer({headersTimeout:10000},async (req,res)=>{
    protect(res);
    const json = (status,data) => res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(data));
    const fail = (status,error) => json(status,{error});
    const host = '127.0.0.1:'+server.address().port;
    if (!sameOrigin(req,host)) return fail(403,'Open QuantumShift using its printed address.');
    try {
      if (req.method==='GET') {
        const file = files.get(req.url);
        if (file) return res.writeHead(200,{'Content-Type':types[file.split('.').pop()]}).end(await readFile(new URL('../site/'+file,import.meta.url)));
        if (req.url==='/api/state') return json(200,state());
        const [,which,kind] = /^\/api\/(own|sample)\.(html|json)$/.exec(req.url) ?? [];
        if (which) {
          const result = latest[which];
          if (!result) return fail(404,'Run a check first.');
          res.setHeader('Content-Disposition','attachment; filename="quantumshift-report.'+kind+'"');
          return res.writeHead(200,{'Content-Type':kind==='html' ? types.html : 'application/json'}).end(kind==='html' ? reportPage(result) : JSON.stringify(result,null,2));
        }
        return fail(404,'Unknown address.');
      }
      if (req.method!=='POST' || !['/api/check','/api/restart-sample','/api/test-plan','/api/examine-key'].includes(req.url)) return fail(404,'Unknown address.');
      if (req.headers.origin!=='http://'+host) return fail(403,'Local requests only.');
      if (req.url==='/api/restart-sample') {
        if (!busy || !running.size) return fail(409,'No sample app is being checked.');
        await restartSample();
        return json(200,{ok:true});
      }
      if (req.url==='/api/examine-key') {
        if (req.headers['content-type']?.split(';')[0]!=='application/json') return fail(415,'Expected JSON.');
        let input;
        try { input = await readJson(req); } catch (error) { return fail(error instanceof RangeError ? 413 : 400,'Send the key as JSON.'); }
        // A public key only. examine() never reads a private key, runs nothing and sends nothing.
        try { return json(200,examine(String(input.text ?? ''))); }
        catch (error) { return fail(400,error.message); }
      }
      if (req.headers['content-type']?.split(';')[0]!=='application/json') return fail(415,'Expected JSON.');
      if (req.url==='/api/test-plan') {
        let input;
        try { input = planTimes.parse(await readJson(req)); } catch { return fail(400,'Choose the two times with the sliders.'); }
        if (testing) return fail(409,'A plan is already being tested.');
        return await runPlan(res,input);
      }
      if (busy) return fail(409,'A check is already running. Stop it first.');
      let input;
      try {
        input = request.parse(await readJson(req));
        if (input.url) parseTarget(input.url);
        carrier(input);
      } catch (error) {
        if (error instanceof RangeError) return fail(413,'The form is too large.');
        if (error instanceof z.ZodError || error instanceof SyntaxError) return fail(400,'Check the app name, audience and extra claims.');
        return fail(400,error.message);
      }
      if (busy) return fail(409,'A check is already running. Stop it first.');
      await runCheck(req,res,input,fail);
    } catch {
      if (res.headersSent) res.destroy(); else fail(500,'QuantumShift could not finish. Restart it and try again.');
    }
  });
  server.listen(port,'127.0.0.1');
  try { await once(server,'listening'); }
  catch (error) { await issuer.close(); throw error; }
  return {
    origin:'http://127.0.0.1:'+server.address().port, issuer,
    async close() { busy?.abort(); testing?.abort(); for (const app of running.values()) await app.close(); await issuer.close(); server.close(); server.closeAllConnections(); }
  };
}

export async function main(args) {
  try {
    const {values} = parseArgs({args, options:{port:{type:'string',default:'4300'},'issuer-port':{type:'string',default:'4310'}}});
    const {origin} = await listen({port:Number(values.port), issuerPort:Number(values['issuer-port'])});
    console.log('QuantumShift is running at '+origin+'\nOpen that address in your browser. Press Ctrl+C to stop.');
  } catch (error) {
    console.error(error.code==='EADDRINUSE' ? 'Port '+error.port+' is already in use. Try: npm start -- --port 4301' : error.message);
    process.exitCode = 1;
  }
}
if (import.meta.main) await main(process.argv.slice(2));
