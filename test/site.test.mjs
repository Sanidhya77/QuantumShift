import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, get } from 'node:http';
import { once } from 'node:events';
import { listen } from '../src/site.mjs';
import * as cached from '../examples/apps/cached.mjs';
import * as both from '../examples/apps/both.mjs';

async function open(t) {
  const site = await listen({port:0, issuerPort:0, wait:{every:20,limit:300}});
  t.after(()=>site.close());
  return site;
}
const form = {name:'Orders', mode:'both', audience:'my-app', claims:{}, type:'JWT'};
const post = (origin,data,headers={}) => fetch(origin+'/api/check',{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:typeof data==='string'?data:JSON.stringify(data)});
const events = async response => (await response.text()).trim().split('\n').map(line=>JSON.parse(line));

test('a setup failure supersedes the previous ready result and downloads', async t=>{
  const {origin,issuer} = await open(t);
  const app = await both.start({...issuer.settings,port:0});
  t.after(app.close);
  const check = async audience=>(await events(await post(origin,{...form,url:app.url,audience}))).at(-1).result;
  assert.equal((await check('my-app')).verdict,'READY');
  assert.equal((await check('other')).verdict,'SETUP');
  const state = await (await fetch(origin+'/api/state')).json();
  assert.ok(!state.own);
  for (const extension of ['json','html']) assert.equal((await fetch(origin+'/api/own.'+extension)).status,404);
});

test('login material in the request URL stays out of events, state and reports', async t=>{
  const {origin,issuer} = await open(t);
  const app = await both.start({...issuer.settings,port:0});
  t.after(app.close);
  const canary = 'eyJhbGciOiJSUzI1NiJ9.canary0123456789.canary';
  const url = app.url+'/orders/'+canary+'/anna@example.com?login=query-canary';
  const stream = await (await post(origin,{...form,url})).text();
  assert.match(stream,/READY/);
  const outputs = await Promise.all(['state','own.html','own.json'].map(async path=>(await fetch(origin+'/api/'+path)).text()));
  assert.ok([stream,...outputs].every(text=>!text.includes('canary') && !text.includes('anna')));
  // The page itself has a name, so that two reports can be told apart.
  assert.ok(outputs.every(text=>text.includes('/api/me/orders/[hidden]/[hidden]')));
});

test('the page advertises a large link preview and serves its PNG locally', async t=>{
  const {origin} = await open(t);
  const head = (await (await fetch(origin)).text()).split('</head>')[0];
  const meta = new Map([...head.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]+)"/g)].map(([,key,value])=>[key,value]));
  assert.equal(meta.get('og:title'),'QuantumShift: add quantum-safe keys without breaking your logins');
  assert.equal(meta.get('og:description'),'Add quantum-safe login keys to your app without locking people out. QuantumShift tests a copy of your own app, says what would break, and plans the switch from RSA to ML-DSA-44.');
  assert.equal(meta.get('twitter:card'),'summary_large_image');
  assert.equal(meta.get('og:image'),'https://quantumshift.netlify.app/og-image.png');
  for (const field of ['title','description','image']) assert.equal(meta.get('twitter:'+field),meta.get('og:'+field));
  const response = await fetch(origin+'/og-image.png');
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/png');
  const png = Buffer.from(await response.arrayBuffer());
  assert.ok(png.length<400000);
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630]);
});

test('the page and everything it loads come from this computer', async t=>{
  const {origin} = await open(t);
  const page = await fetch(origin);
  assert.match(page.headers.get('content-security-policy'),/default-src 'none'.*script-src 'self'; style-src 'self'/);
  const seen = new Set(), queue = ['/'];
  while (queue.length) {
    const path = queue.pop();
    if (seen.has(path)) continue;
    seen.add(path);
    const response = await fetch(origin+path);
    assert.equal(response.status,200,path);
    if (!/html|css|javascript/.test(response.headers.get('content-type'))) continue;
    const text = await response.text();
    assert.doesNotMatch(text,/<[^>]+\sstyle=|<script(?![^>]*src=)|\son\w+="/,path);
    for (const [,next] of text.matchAll(/(?:src="|href="(?!#|https)|from '\.|url\()(\/[\w.-]+)/g)) queue.push(next);
    assert.doesNotMatch(text,/(?:src="|@import |url\(|from ')https?:/,path);
  }
  for (const path of ['/style.css','/app.mjs','/motion.mjs','/archivo.woff2','/jetbrains-mono.woff2','/mark.svg']) assert.ok(seen.has(path),path);
  for (const path of ['/../package.json','/..%2fpackage.json','/src/site.mjs','/site/app.mjs']) assert.equal((await fetch(origin+path)).status,404);
});

test('a sample check streams events, keeps the result and saves a report without logins', async t=>{
  const {origin} = await open(t);
  assert.equal((await fetch(origin+'/api/sample.html')).status,404);
  const list = await events(await post(origin,{...form,sample:'breaks'}));
  const done = list.at(-1);
  assert.equal(done.type,'done');
  assert.equal(done.result.verdict,'NOT_READY');
  assert.equal(done.result.name,'Report service (sample)');
  assert.match(done.text.headline,/stops everyone logging in/);
  const {own,sample,busy} = await (await fetch(origin+'/api/state')).json();
  assert.equal(busy,false);
  assert.equal(own,null);
  assert.deepEqual(sample.result,done.result);
  const saved = await fetch(origin+'/api/sample.html');
  assert.match(saved.headers.get('content-disposition'),/attachment/);
  const html = await saved.text(), json = await (await fetch(origin+'/api/sample.json')).text();
  assert.match(html,/Fix this first/);
  for (const text of [html,json]) assert.doesNotMatch(text,/<script|eyJ|"d"|"priv"|"n":/);
  assert.equal((await events(await post(origin,{...form,sample:'passes'}))).at(-1).result.verdict,'READY');
});

test('names are treated as text in the saved report', async t=>{
  const {origin,issuer} = await open(t);
  const app = await cached.start({port:0,jwksUrl:issuer.settings.jwksUrl,issuer:issuer.settings.issuer,audience:'my-app'});
  t.after(()=>app.close());
  await events(await post(origin,{...form,name:'<img src=x onerror=alert(1)>"&',url:app.url+'?<b>'}));
  const html = await (await fetch(origin+'/api/own.html')).text();
  assert.doesNotMatch(html,/<img|<b>&|onerror=alert\(1\)>/);
  assert.match(html,/&#60;img src=x/);
});

test('requests from other pages, other hosts and bad forms are refused', async t=>{
  const {origin} = await open(t);
  const ok = {...form,sample:'passes'};
  assert.equal((await post(origin,ok,{origin:'http://evil.example'})).status,403);
  const {port} = new URL(origin);
  const [rebound] = await once(get({host:'127.0.0.1',port,path:'/api/state',headers:{Host:'evil.example:'+port}}),'response');
  rebound.resume();
  assert.equal(rebound.statusCode,403);
  assert.equal((await post(origin,ok,{'content-type':'text/plain'})).status,415);
  assert.equal((await post(origin,'x'.repeat(40000))).status,413);
  for (const bad of ['{',{...form},{...ok,url:'http://localhost/'},{...ok,mode:'x'},{...ok,extra:1},{...ok,type:'x'},{...ok,name:''},{...ok,name:'a\u0000b'},{...ok,claims:{iss:'x'}},{...ok,claims:[]},
    {...form,url:'http://example.com/'},{...form,url:'http://192.168.1.1/'},{...form,url:'file:///etc/passwd'}]) {
    const response = await post(origin,bad);
    assert.equal(response.status,400,JSON.stringify(bad));
    assert.ok((await response.json()).error);
  }
});

test('the sample that hides the lockout seems fine until it is restarted', async t=>{
  const site = await listen({port:0, issuerPort:0, wait:{every:20,limit:5000}});
  t.after(()=>site.close());
  const {origin} = site, restart = (headers={}) => fetch(origin+'/api/restart-sample',{method:'POST',headers:{origin,...headers}});
  assert.equal((await restart()).status,409,'nothing is running yet');
  const response = await post(origin,{...form,sample:'quiet'});
  const list = [];
  let rest = '', restarted = 0;
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    const lines = (rest+chunk).split('\n');
    rest = lines.pop();
    for (const event of lines.map(line=>JSON.parse(line))) {
      list.push(event);
      if (event.type!=='waiting' || !event.fetched || restarted++) continue;
      assert.equal((await restart({origin:'http://evil.example'})).status,403);
      const [first,second] = (await Promise.all([restart(),restart()])).map(({status})=>status);
      assert.ok([first,second].includes(200) && [first,second].every(status=>[200,409].includes(status)),'pressing twice is safe');
    }
  }
  assert.ok(restarted,'the run asks for a restart');
  const before = list.filter(event=>event.type==='probe' && event.alg==='RS256' && event.kid.startsWith('rsa') && event.status===200);
  assert.ok(before.length>1,'RSA logins still work after the new key was added');
  const {result} = list.at(-1);
  assert.equal(result.verdict,'NOT_READY');
  assert.equal(result.name,'Billing app (sample)');
  assert.deepEqual(result.checks.map(check=>check.status),[200,401,401,401,401,401]);
});

test('one check runs at a time, and leaving the page stops it', async t=>{
  const site = await listen({port:0, issuerPort:0, wait:{every:20,limit:60000}});
  t.after(()=>site.close());
  const {origin,issuer} = site;
  const app = await cached.start({port:0,jwksUrl:issuer.settings.jwksUrl,issuer:issuer.settings.issuer,audience:'my-app'});
  t.after(()=>app.close());
  const leave = new AbortController();
  const response = await fetch(origin+'/api/check',{method:'POST',signal:leave.signal,headers:{origin,'content-type':'application/json'},body:JSON.stringify({...form,url:app.url})});
  const reader = response.body.getReader();
  let text = '';
  while (!text.includes('new-list')) text += Buffer.from((await reader.read()).value).toString();
  assert.equal((await post(origin,{...form,sample:'passes'})).status,409);
  leave.abort();
  for (let i=0;i<100 && (await (await fetch(origin+'/api/state')).json()).busy;i++) await new Promise(r=>setTimeout(r,20));
  assert.equal((await events(await post(origin,{...form,sample:'passes'}))).at(-1).result.verdict,'READY');
});

test('no request except the check itself reaches the app, and closing frees both ports', async t=>{
  let hits = 0;
  const app = createServer((q,r)=>{hits++; r.writeHead(401).end();}).listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>{app.close(); app.closeAllConnections();});
  const site = await listen({port:0, issuerPort:0, wait:{every:20,limit:60}});
  await fetch(site.origin+'/api/state');
  assert.equal(hits,0);
  await site.close();
  await assert.rejects(fetch(site.origin));
  await assert.rejects(fetch(site.issuer.settings.jwksUrl));
});

test('a plan is tested with the two times from the page, one test at a time', async t=>{
  const {origin} = await open(t), send = (body,headers) => fetch(origin+'/api/test-plan',{method:'POST',headers:{'content-type':'application/json',origin,...headers},body:JSON.stringify(body)});
  for (const body of [{cache:10},{cache:11,life:30},{cache:10,life:30,extra:1},{cache:'10',life:30}]) assert.equal((await send(body)).status,400,JSON.stringify(body));
  assert.equal((await send({cache:10,life:30},{origin:'http://evil.example'})).status,403);
  assert.equal((await send({cache:10,life:30},{'content-type':'text/plain'})).status,415);
  const first = await send({cache:1,life:5});
  assert.equal((await send({cache:1,life:5})).status,409);
  const list = await events(first), {result} = list.at(-1);
  assert.equal(list[0].type,'begin');
  assert.equal(result.verdict,'HOLDS');
  assert.deepEqual(result.scenarios.map(({verdict})=>verdict),['HOLDS','BREAKS','BREAKS']);
  // Leaving the page stops the test and frees the next one.
  const left = new AbortController(), second = await fetch(origin+'/api/test-plan',{method:'POST',headers:{'content-type':'application/json',origin},body:'{"cache":1,"life":5}',signal:left.signal});
  await second.body.getReader().read();
  left.abort();
  for (let i=0;i<100;i++) { const next = await send({cache:1,life:5}); if (next.status===200) { await next.body.cancel(); return; } await next.text(); await new Promise(done=>setTimeout(done,50)); }
  assert.fail('The next test never started');
});
