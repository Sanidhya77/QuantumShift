import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { readData, inputs } from './contract.mjs';
import { verify } from './review.mjs';
import { suggest } from './suggest.mjs';
import { migrationBrief } from './brief.mjs';
import { regression } from './commands.mjs';
import { retirement, retirementInputs } from './retirement.mjs';
import { portable } from './portable/package.mjs';
import { compatibility } from './compatibility.mjs';

const files = new Map([
  ['/', ['index.html','text/html']],
  ['/style.css', ['style.css','text/css']],
  ['/app.mjs', ['app.mjs','text/javascript']],
  ['/retirement.mjs', ['retirement.mjs','text/javascript']],
  ['/compatibility.mjs', ['compatibility.mjs','text/javascript']],
  ['/dm-sans.woff2', ['dm-sans.woff2','font/woff2']],
  ['/mark.svg', ['mark.svg','image/svg+xml']]
]);
const packet = z.strictObject({contract:z.unknown(),plan:z.unknown()});
const reviewId = z.string().regex(/^[a-f0-9]{20}$/);
const exportRequest = packet.extend({
  scenario:z.enum(['rollback','retirement']), id:reviewId, retest:reviewId.nullable()
});
const limit = 32768;

async function review({contract,plan}) {
  const original=await verify(contract,plan);
  const advice=await suggest(original);
  return {original,advice,regression:regression(original.rules)};
}

async function body(request) {
  const chunks=[];
  let size=0;
  for await(const chunk of request) {
    size+=chunk.length;
    if(size>limit) throw new RangeError('body');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function listen(port=0) {
  const contract=await readData(new URL('../examples/campus.json', import.meta.url));
  const plan=await readData(new URL('../examples/rollback.json', import.meta.url));
  let busy=false, example;
  const server=createServer({requestTimeout:15000,headersTimeout:10000},async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'");
    const send=(status,data)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(data));
    const fail=(status,error)=>send(status,{error});
    const host='127.0.0.1:'+server.address().port;
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host))
      return fail(403,'Open the console using its printed local address.');
    const asset=files.get(req.url);
    if(req.method==='GET' && asset) {
      try {
        const content=await readFile(new URL('../dashboard/'+asset[0],import.meta.url));
        return res.writeHead(200,{'Content-Type':asset[1].startsWith('text/') ? asset[1]+'; charset=utf-8' : asset[1]}).end(content);
      } catch {return fail(500,'Dashboard assets unavailable.');}
    }
    const initial=req.method==='GET' && req.url==='/api/example';
    const exporting=req.url==='/api/package';
    const checking=req.url==='/api/compatibility';
    let retire=req.url==='/api/retirement';
    if(!initial && !(req.method==='POST' && (retire || exporting || checking || req.url==='/api/review'))) return fail(404,'Unknown dashboard route.');
    if(!initial) {
      if(req.headers.origin!=='http://'+host) return fail(403,'Local requests only.');
      if(req.headers['content-type']?.split(';')[0] !== 'application/json') return fail(415,'Expected JSON.');
      if(Number(req.headers['content-length'])>limit) return fail(413,'Maximum configuration size is 32 KiB.');
    }
    if(initial && example) return send(200,example);
    if(busy) return fail(409,'A verification is already running. Try again in a few seconds.');
    busy=true;
    try {
      let data;
      try {
        if(checking) return send(200,await compatibility(await body(req)));
        data=initial?{contract,plan}:(exporting?exportRequest:packet).parse(await body(req));
        if(exporting) retire=data.scenario==='retirement';
        if(retire) retirementInputs(data.contract,data.plan);
        else inputs(data.contract,data.plan);
      } catch(err) {
        if(err instanceof RangeError && err.message==='body') return fail(413,'Maximum configuration size is 32 KiB.');
        if(checking){
          if(err instanceof SyntaxError || err instanceof z.ZodError) return fail(400,'Select a supported fixture and byte limit.');
          throw err;
        }
        return fail(400,'Check the version 1 contract, schedule and supported fields.');
      }
      const result=retire ? await retirement(data.contract,data.plan) : await review(data);
      if(exporting){
        if(data.id!==result.original.id || data.retest!==(result.advice.candidate?.id??null))
          return fail(409,'The review changed. Run verification again before exporting.');
        const archive=await portable(result);
        return res.writeHead(200,{'Content-Type':'application/zip',
          'Content-Disposition':'attachment; filename="quantumshift-'+data.id+'.zip"'}).end(archive);
      }
      result.brief=migrationBrief(result.original,result.advice);
      if(initial) example=result;
      return send(200,result);
    } catch {
      return fail(500,'Replay did not complete. Check the Node version and restart the local engine.');
    } finally {busy=false;}
  });
  server.listen(port,'127.0.0.1');
  await once(server,'listening');
  return {server,origin:'http://127.0.0.1:'+server.address().port};
}

if(import.meta.main) {
  const {origin}=await listen();
  console.log('QuantumShift dashboard · '+origin+'\nLocal reference adapter · Ctrl+C to stop');
}
