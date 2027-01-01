// Run node hosting/build.mjs first. Only --live contacts the published site.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {buffer} from 'node:stream/consumers';
import demo from '../hosting/functions/demo.mjs';

const {chromium} = await import(pathToFileURL(process.env.QS_PLAYWRIGHT ?? 'tmp/dashboard-browser/node_modules/playwright-core/index.mjs').href);
const base = 'tmp/qs-netlify/public/';
const csp = (await readFile('hosting/netlify.toml','utf8')).match(/Content-Security-Policy = "(.*)"/)[1];
let origin = 'https://quantumshift.netlify.app';
const server = createServer(async(req,res)=>{
  if (req.url.startsWith('/api/')) {
    const reply = await demo(new Request(origin+req.url,{method:req.method,headers:req.headers,body:await buffer(req)}));
    res.writeHead(reply.status,Object.fromEntries(reply.headers)).end(Buffer.from(await reply.arrayBuffer()));
    return;
  }
  const file = req.url==='/' ? 'index.html' : req.url.slice(1);
  const types = {mjs:'text/javascript',html:'text/html',css:'text/css',json:'application/json',woff2:'font/woff2',svg:'image/svg+xml'};
  const data = /^[\w.-]+$/.test(file) && await readFile(base+file).catch(()=>null);
  if (!data) return res.writeHead(404).end();
  res.writeHead(200,{'Content-Security-Policy':csp,'Content-Type':types[file.split('.').at(-1)] ?? 'application/octet-stream'}).end(data);
});
const browser = await chromium.launch({executablePath:process.env.QS_CHROME});
try {
  if (!process.argv.includes('--live')) {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    origin = 'http://127.0.0.1:'+server.address().port;
  }
  const page = await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:900}});
  page.setDefaultTimeout(60000);
  const errors = [], posts = [], frameWarnings = [];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
  page.on('console',msg=>{
    if (msg.type()!=='error') return;
    if (msg.location().url==='about:srcdoc' && /inline (style|script) violates/.test(msg.text())) {
      frameWarnings.push(msg.text().split(' violates')[0]);
    } else errors.push(msg.text().slice(0,180));
  });
  page.on('request',r=>{
    if (!r.url().startsWith(origin+'/') && !r.url().startsWith('blob:')) errors.push('Outside request');
    if (r.method()==='POST') posts.push(r.postDataJSON());
  });
  page.on('response',r=>{if(r.status()>=400) console.log(new URL(r.url()).pathname,r.status());});
  const $ = s=>page.locator(s);
  const response = await page.goto(origin+'/#/check');
  assert.ok(response.headers()['content-security-policy']?.includes("connect-src 'self'"));
  assert.equal(await $('#url,#claims').count(),0);
  await $('#idle button').click();
  await $('#over').waitFor();
  assert.match(await $('#over-note').innerText(),/^Not ready\./);
  await $('#open-report').click();
  await $('#fix-body').waitFor();
  const [report] = await Promise.all([page.waitForEvent('download'),page.getByText('Save report',{exact:true}).click()]);
  assert.match(await readFile(await report.path(),'utf8'),/Report service \(sample\)/);
  assert.match(await $('#log-title + span').textContent(),/^Every request sent to the sample app,/);
  console.log('ok  sample and report download');
  await page.getByText('Test the updated sample',{exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#over-note').textContent.startsWith('Ready.'));
  console.log('ok  updated sample');
  await $('input[value="quiet"]').check();
  await $('#idle button').click();
  await $('#over').waitFor();
  assert.match(await $('#over-note').innerText(),/^Not ready\./);
  assert.match(await $('#log').textContent(),/Sample restarted/);
  console.log('ok  automatic restart on billing sample');
  await page.goto(origin+'/#/check');
  await $('input[value="fooled"]').check();
  await $('#idle button').click();
  await $('#over').waitFor();
  await $('#open-report').click();
  await $('#attacks').waitFor();
  assert.equal(await $('#attack-rows li').count(),8);
  assert.equal(await $('#attack-rows .no').count(),7);
  console.log('ok  forged logins on the old login service');
  await page.goto(origin+'/#/key');
  await $('#key-samples button').first().click();
  await $('.key-card .forged').waitFor();
  assert.equal((await $('.key-card .chip').first().innerText()).trim(),'Broken');
  assert.ok(await $('#key-text').isDisabled());
  await $('#key-samples button').nth(1).click();
  await page.waitForFunction(()=>document.querySelector('#key-result .chip')?.textContent.includes('Quantum-safe'));
  console.log('ok  sample keys are attacked, and the box for an own key stays closed');
  await page.goto(origin+'/#/switch');
  await page.waitForFunction(()=>document.querySelector('#switch-ready span').textContent);
  assert.equal(await $('#switch-ready span').textContent(),'This demo only tests samples. Check every app that reads your keys with the local edition before step 1.');
  // The plan test plays by itself when the walls come into view.
  await $('#walls').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('#test-plan').textContent==='Test again');
  assert.match(await $('#trial-state').innerText(),/^Your plan held/);
  console.log('ok  switch test');
  await page.goto(origin+'/#/libraries');
  await $('#own-files').setInputFiles({name:'requirements.txt',mimeType:'text/plain',buffer:Buffer.from('pyjwt==2.4.0\n')});
  await $('.own-row').waitFor();
  await page.setViewportSize({width:390,height:844});
  await page.goto(origin+'/#/check');
  await $('#connect').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(posts.slice(0,6),['breaks','passes','quiet','fooled','weak','pq'].map(sample=>({sample})));
  assert.equal(posts.length,7);
  assert.deepEqual(Object.keys(posts[6]).sort(),['cache','life']);
  if (frameWarnings.length) {
    assert.equal(origin,'https://quantumshift.netlify.app');
    assert.equal(await $('script[src^="/.netlify/scripts/hud"]').count(),1);
    console.warn('Hosted toolbar frame blocked by CSP:',frameWarnings);
  }
  assert.deepEqual(errors,[]);
  console.log('ok  local file scan, mobile width and network requests on '+origin);
} finally {
  await browser.close();
  server.close();
}
