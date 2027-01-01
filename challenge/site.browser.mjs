// Optional browser test of the site. Needs Playwright, which is not a dependency of this project.
// QS_PLAYWRIGHT is the path of an installed playwright module. QS_CHROME is an optional browser path.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { listen } from '../src/site.mjs';
import * as cached from '../examples/apps/cached.mjs';
import * as fooled from '../examples/apps/easy-to-fool.mjs';
import * as onlyKnown from '../examples/apps/only-known.mjs';
import * as both from '../examples/apps/both.mjs';

const { chromium } = (await import(pathToFileURL(process.env.QS_PLAYWRIGHT ?? 'tmp/dashboard-browser/node_modules/playwright-core/index.mjs').href)).default;
const pictures = process.env.QS_PICTURES;
const wait = {every:200,limit:4000};
const site = await listen({port:0, issuerPort:0, wait});
const {jwksUrl,issuer} = site.issuer.settings;
const browser = await chromium.launch({...(process.env.QS_CHROME && {executablePath:process.env.QS_CHROME})});
let done = 0;

async function visit(name, options, run) {
  const context = await browser.newContext({viewport:{width:1280,height:900}, ...options});
  const page = await context.newPage(), problems = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror',error=>problems.push(error.message));
  page.on('console',message=>{ if (message.type()==='error' && !/status of 4\d\d/.test(message.text())) problems.push(message.text()); });
  page.on('request',request=>{ if (!request.url().startsWith(site.origin+'/') && !request.url().startsWith('blob:')) problems.push('Outside request: '+request.url()); });
  await run(page, selector=>page.locator(selector));
  assert.deepEqual(problems,[],name);
  await context.close();
  console.log('ok  '+name);
  done++;
}
const wide = page => page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const finish = $ => $('#over').waitFor();

try {
  await visit('forged logins are chosen, sent and explained',{reducedMotion:'reduce'},async(page,$)=>{
    const app = await fooled.start({port:0,jwksUrl,issuer,audience:'my-app'});
    try {
      await page.goto(site.origin+'/#/check');
      await $('#name').fill('Old login service');
      await $('#url').fill(app.url);
      await $('#more summary').click();
      await $('#attack').selectOption('yes');
      await $('#idle button').click();
      await finish($);
      await $('#open-report').click();
      await $('#attacks').waitFor();
      assert.match(await $('#fix-title').innerText(),/falls for 7 of 8/);
      assert.equal(await $('#attack-rows li').count(),8);
      assert.equal(await $('#attack-rows .no').count(),7);
      assert.ok(await wide(page));
    } finally { await app.close(); }
  });
  await visit('made-up keys and a larger quantum-safe key are chosen, sent and explained',{},async(page,$)=>{
    const app = await onlyKnown.start({port:0,jwksUrl,issuer,audience:'my-app',faults:['algorithm','curve']});
    const large = await both.start({port:0,jwksUrl,issuer,audience:'my-app',cookie:'sid',algorithms:['RS256','ML-DSA-65']});
    try {
      await page.goto(site.origin+'/#/check');
      await $('#name').fill('Course service');
      await $('#url').fill(app.url);
      await $('#more summary').click();
      await $('#unknown-keys').selectOption('yes');
      if (pictures) await page.screenshot({path:pictures+'/unknown-form.png',fullPage:true});
      await $('#idle button').click();
      await finish($);
      assert.match(await $('#log').innerText(),/Made up[^]*New elliptic curve/);
      await $('#open-report').click();
      await $('#unknown').waitFor();
      assert.match(await $('#fix-title').innerText(),/meets a key it does not know/);
      assert.equal(await $('#unknown-rows li').count(),3);
      assert.equal(await $('#unknown-rows .no').count(),2);
      assert.ok(!await $('#attacks').isVisible());
      if (pictures) { await page.waitForTimeout(1500); await page.screenshot({path:pictures+'/unknown.png',fullPage:true}); }
      await page.setViewportSize({width:390,height:844});
      assert.ok(await wide(page));
      if (pictures) { await $('#unknown').scrollIntoViewIfNeeded(); await page.waitForTimeout(800); await $('#unknown').screenshot({path:pictures+'/unknown-phone.png'}); }
      await page.setViewportSize({width:1280,height:900});
      await page.goto(site.origin+'/#/check');
      await $('#url').fill(large.url);
      await $('#unknown-keys').selectOption('');
      await $('#new-alg').selectOption('ML-DSA-65');
      assert.match(await $('#signature-text').innerText(),/3,309 squares/);
      await $('#place').selectOption('cookie');
      await $('#carrier').fill('sid');
      await $('#idle button').click();
      await finish($);
      if (pictures) await page.screenshot({path:pictures+'/larger.png',fullPage:true});
      await $('#open-report').click();
      await $('#first').waitFor();
      assert.match(await $('#cause').innerText(),/ML-DSA-65 signature alone takes 4,412/);
      assert.match(await $('#circuit').innerText(),/ML-DSA-65/);
      assert.ok(!await $('#unknown').isVisible());
      if (pictures) { await page.waitForTimeout(1000); await page.screenshot({path:pictures+'/larger-fix.png',fullPage:true}); }
    } finally { await app.close(); await large.close(); }
  });
  await visit('request locations stay out of browser storage and the activity log',{reducedMotion:'reduce'},async(page,$)=>{
    const app = await both.start({port:0,jwksUrl,issuer,audience:'my-app'});
    try {
      await page.goto(site.origin+'/#/check');
      await $('#name').fill('Private route');
      await $('#url').fill(app.url+'/orders/eyJhbGciOiJSUzI1NiJ9.canary0123456789.canary?login=query-canary');
      await $('#idle button').click();
      await finish($);
      assert.ok(!await page.evaluate(()=>JSON.stringify(localStorage).includes('canary')));
      assert.ok(!(await $('body').innerText()).includes('canary'));
      assert.match(await $('body').innerText(),/\/api\/me\/orders\/\[hidden\]/);
      await $('#url').fill('http://127.0.0.1:9/');
      await $('#idle button').click();
      await $('#problem').waitFor();
      await $('[data-step=switch]').click();
      await $('#plan').waitFor();
      assert.match(await $('#switch-ready').innerText(),/No app checked yet/);
      await page.goto(site.origin+'/#/libraries');
      await $('#own-files').setInputFiles([
        {name:'requirements.txt',mimeType:'text/plain',buffer:Buffer.from('pyjwt==2.12.0')},
        {name:'package-lock.json',mimeType:'application/json',buffer:Buffer.from('{')}
      ]);
      await $('.own-row').waitFor();
      const note = await $('#own-found').innerText();
      assert.match(note,/Not read.*package-lock.json/i);
      assert.match(note,/inferred/i);
    } finally { await app.close(); }
  });

  await visit('the sample goes from Home to a report, a fixed app and a plan',{},async(page,$)=>{
    await page.goto(site.origin);
    await $('.pitch >> text=Check my app').click();
    await $('#try-sample').click();
    await finish($);
    assert.match(await $('#over-note').innerText(),/^Not ready\. Adding the new key stops everyone logging in\.$/);
    assert.deepEqual(await $('#rows .result').allInnerTexts(),['Passed','Failed','Failed','Passed','Not proven','Not proven']);
    if (pictures) await page.screenshot({path:pictures+'/check.png',fullPage:true});
    await $('#open-report').click();
    await $('#fix-body').waitFor();
    assert.equal(await $('#circuit button[aria-pressed=true] .name b').innerText(),'RSA login, after the new key');
    await $('#circuit button').nth(4).click();
    assert.equal(await $('#detail h3').innerText(),'Refused, but this proves nothing yet');
    const [saved] = await Promise.all([page.waitForEvent('download'),$('text=Save report').click()]);
    assert.equal(saved.suggestedFilename(),'quantumshift-report.html');
    assert.match(await readFile(await saved.path(),'utf8'),/Fix this first/);
    if (pictures) { await page.waitForTimeout(1500); await page.screenshot({path:pictures+'/fix.png',fullPage:true}); }
    await $('text=Test the updated sample').click();
    await finish($);
    assert.match(await $('#over-note').innerText(),/^Ready\./);
    await $('#open-report').click();
    await page.waitForFunction(()=>document.querySelector('#fix-chip').textContent==='Ready');
    await $('[data-step=switch]').click();
    await $('#plan').waitFor();
    // A sample is not the person's own app, so it must not unlock their plan.
    assert.match(await $('#switch-ready').innerText(),/No app checked yet/);
    const [plan] = await Promise.all([page.waitForEvent('download'),$('#save-plan').click()]);
    assert.match(await readFile(await plan.path(),'utf8'),/When: 40 min after step 1/);
    if (pictures) await page.screenshot({path:pictures+'/switch.png',fullPage:true});
  });

  await visit('the opening turns into 401, and its words never cover each other',{},async(page,$)=>{
    await page.goto(site.origin);
    const strong = () => page.evaluate(()=>['open','inside','wall'].filter(id=>Number(getComputedStyle(document.querySelector('#film-'+id)).opacity)>0.5));
    const go = part => page.evaluate(part=>{ const film=document.querySelector('#film'); scrollTo({top:film.offsetTop+(film.offsetHeight-innerHeight)*part,behavior:'instant'}); },part);
    const seen = [];
    for (const part of [0,0.36,0.79,0.36,0]) { await go(part); await page.waitForTimeout(120); seen.push((await strong()).join()); }
    assert.deepEqual(seen,['open','inside','wall','inside','open']);
    // A button that is out of sight can't be pressed by accident, and Tab brings it back.
    await go(0.79);
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.pitch .primary')).pointerEvents),'none');
    await page.evaluate(()=>document.querySelector('.pitch .primary').focus({preventScroll:true}));
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#film-open')).opacity==='1');
    // The keys have exactly as many bytes as the wall has places, and RSA's 256 spell the answer.
    assert.deepEqual(await page.evaluate(async()=>{ const {digits,total,wall}=await import('/film.mjs'); return [false,true].map(tall=>[total,wall(tall).places.length,new Set(wall(tall).places.map(String)).size,digits(tall).cells.length]); }),[[1568,1568,1568,256],[1568,1568,1568,256]]);
  });

  await visit('the story follows the reader, and its lockout can be run for real',{},async(page,$)=>{
    await page.goto(site.origin);
    await $('text=See what can go wrong').click();
    const clock = async() => { const text = await $('#story-clock').innerText(), step = $('#story-steps .on .when'); assert.equal(await step.textContent(),text); return text+': '+await $('#story-chip').innerText(); };
    const seen = [];
    for (let i=0;i<6;i++) {
      await $('#story-steps li').nth(i).evaluate(step=>step.scrollIntoView({block:'center',behavior:'instant'}));
      await page.waitForFunction(i=>document.querySelectorAll('#story-steps li')[i].classList.contains('on'),i);
      seen.push(await clock());
    }
    assert.deepEqual(seen,['Monday, 10:00: Logins work','Monday, 10:05: Logins work','Monday, 10:06: Logins still work','Thursday, 03:00: Restarting','Thursday, 03:01: Nobody can log in','Back on Monday: Live app is safe']);
    // The story also plays backwards, and the words of a step stay beside its scene.
    const reached = () => $('#story-rail b').evaluateAll(nodes=>nodes.map(node=>node.className).join(' ').trim());
    assert.equal(await reached(),'ok ok ok un no ok');
    await $('#story-steps li').nth(2).evaluate(step=>step.scrollIntoView({block:'center',behavior:'instant'}));
    await page.waitForFunction(()=>document.querySelectorAll('#story-steps li')[2].classList.contains('on'));
    assert.equal(await reached(),'ok ok ok');
    const box = await $('#story-steps .on .step').boundingBox();
    assert.ok(box.y>=0 && box.y+box.height<=900,'the whole step is on screen');
    // The lit row under "What it touches" follows the reader in both directions.
    const lit = async n => { await $('#touch-facts > div').nth(n).evaluate(row=>row.scrollIntoView({block:'center',behavior:'instant'})); await page.waitForFunction(n=>document.querySelectorAll('#touch-facts > div')[n].className==='on',n); };
    for (const n of [0,2,1]) await lit(n);
    await $('#found').evaluate(part=>scrollTo({top:part.offsetTop+100,behavior:'instant'}));
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#found-text')).opacity==='1');
    // Keep the interactive restart available while Chromium renders the queued events.
    wait.limit = 30000;
    await $('text=Break a sample app yourself').click();
    await $('#restart').waitFor();
    assert.equal(new URL(page.url()).hash,'#/check');
    assert.deepEqual((await $('#rows .result').allInnerTexts()).slice(0,2),['Passed','Waiting']);
    if (pictures) await page.screenshot({path:pictures+'/lockout.png'});
    await $('#restart').press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'stop');
    await finish($);
    assert.match(await $('#log').innerText(),/Restarted the sample app/);
    wait.limit = 4000;
    assert.match(await $('#over-note').innerText(),/^Not ready\./);
    await page.goBack();
    await $('#story').waitFor();
    for (const screen of ['home','check','sample','switch']) {
      await page.goto(site.origin+'/#/'+screen);
      const credit = $('footer .maker');
      assert.ok(await credit.isVisible(),screen);
      assert.equal(await credit.getAttribute('href'),'https://github.com/Sanidhya77');
      assert.equal(await credit.getAttribute('rel'),'noopener');
    }
  });

  await visit('an app that remembers the old list shows the waiting step, and can be stopped',{},async(page,$)=>{
    const app = await cached.start({port:0,jwksUrl,issuer,audience:'my-app'});
    await page.goto(site.origin+'/#/check');
    await $('#name').fill('<img src=x onerror=alert(1)>');
    await $('#url').fill(app.url);
    await $('#url').press('Enter');
    await $('#wait').waitFor();
    assert.match(await $('#wait').innerText(),/Waiting for your app to read the new key list/);
    await $('#stop').click();
    assert.equal(await $('#status').innerText(),'Stopped');
    assert.deepEqual(await $('#rows .result').allInnerTexts(),['Passed','Not run','Not run','Not run','Not run','Not run']);
    await $('#idle button').click();
    await finish($);
    assert.match(await $('#over-note').innerText(),/^Not proven\./);
    assert.deepEqual((await $('#rows .result').allInnerTexts()).slice(1),Array(5).fill('Not proven'));
    assert.equal(await $('main img[src=x]').count(),0);
    await $('#open-report').click();
    await $('#fix-body').waitFor();
    assert.equal(await $('#fix-context b').innerText(),'<img src=x onerror=alert(1)>');
    await app.close();
  });

  await visit('a plan is tested, and an old result never stays beside new times',{},async(page,$)=>{
    await page.goto(site.origin+'/#/switch');
    const button = $('#test-plan'), title = name => $('.wall-'+name+' .wall-result b').innerText(), ready = () => page.waitForFunction(()=>document.querySelector('#test-plan').textContent==='Test again');
    // The test starts by itself once the walls come into view.
    await $('#walls').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('#test-plan').textContent==='Stop');
    await button.click();
    await page.waitForFunction(()=>/Nothing was proven/.test(document.querySelector('#trial-state').textContent));
    assert.equal(await $('.wall-result b').count(),0);
    // The server needs a moment to end the stopped test.
    await page.waitForTimeout(400);
    await button.click();
    await ready();
    assert.match(await $('#trial-state').innerText(),/^Your plan held/);
    assert.equal(await title('plan'),'No login was refused');
    for (const name of ['longer','nowait']) assert.match(await title(name),/^\d+ logins refused$/);
    assert.match(await $('.wall-plan canvas').getAttribute('aria-label'),/No login was refused/);
    const save = async() => { const [file] = await Promise.all([page.waitForEvent('download'),$('#save-plan').click()]); return readFile(await file.path(),'utf8'); };
    assert.match(await save(),/## Test of this plan[^]*As planned: none of/);
    if (pictures) await $('#trial').screenshot({path:pictures+'/trial.png'});
    await $('#cache').focus();
    await page.keyboard.press('ArrowRight');
    assert.match(await $('#trial-state').innerText(),/times changed/);
    assert.equal(await $('.wall-result b').count(),0);
    assert.doesNotMatch(await save(),/Test of this plan/);
    // The three steps stand beside each other.
    const tops = await $('#plan > div').evaluateAll(nodes=>nodes.map(node=>Math.round(node.getBoundingClientRect().top)));
    assert.equal(new Set(tops).size,1);
  });

  await visit('the libraries that broke fall, and each one says what to do',{},async(page,$)=>{
    await page.goto(site.origin+'/#/libraries');
    const states = async() => { const words = await $('.lib .state').allInnerTexts(); return ['Works','Refused','Depends'].map(word=>words.filter(text=>text.trim()===word).length); };
    await $('.lib').first().waitFor();
    assert.deepEqual(await states(),[15,10,2]);
    assert.ok(await $('#libraries h2').evaluate(node=>{ const {top} = node.getBoundingClientRect(); return top>=0 && top<innerHeight; }));
    await $('#lib-versions button').nth(1).click();
    assert.deepEqual(await states(),[23,3,1]);
    await $('.lib').filter({hasText:'ruby-jwt'}).focus();
    await page.keyboard.press('Enter');
    assert.match(await $('#lib-detail').innerText(),/ruby-jwt[^]*2\.9\.3 refused[^]*3\.5\.0 skipped[^]*Update it/);
    if (pictures) { await page.waitForTimeout(2000); await $('#libraries').screenshot({path:pictures+'/libraries.png'}); }
  });

  await visit('a cookie login with another key in several processes can be checked, and package files are read on the page',{},async(page,$)=>{
    const app = await both.start({port:0,jwksUrl,issuer,audience:'my-app',cookie:'sid',algorithms:['ES256','ML-DSA-44']});
    await page.goto(site.origin+'/#/check');
    await $('#name').fill('Shop');
    await $('#url').fill(app.url);
    await $('#more summary').click();
    await $('#alg').selectOption('ES256');
    assert.equal(await $('#rows .name b').first().innerText(),'ES256 login, before the change');
    assert.ok(!await $('#carrier-row').isVisible());
    await $('#place').selectOption('cookie');
    await $('#container').selectOption('yes');
    assert.match(await $('#settings').innerText(),/JWKS_URL=http:\/\/host\.docker\.internal:\d+\/keys/);
    await $('#container').selectOption('');
    await $('#processes').fill('40');
    await $('#idle button').click();
    assert.match(await $('#problem').innerText(),/name of the cookie/);
    await $('#carrier').fill('sid');
    await $('#idle button').click();
    assert.match(await $('#problem').innerText(),/from 1 to 32/);
    await $('#processes').fill('2');
    if (pictures) await page.screenshot({path:pictures+'/ways.png',fullPage:true});
    await $('#idle button').click();
    await finish($);
    // A login of normal length does not fit in a cookie. The report says how long it may be.
    assert.match(await $('#over-note').innerText(),/^Not ready\./);
    await $('#open-report').click();
    await $('#first').waitFor();
    assert.match(await $('main[data-view=fix]').innerText(),/Measure one of your real logins[^]*Up to about 86\d fit/);
    if (pictures) { await page.waitForTimeout(1000); await page.screenshot({path:pictures+'/length-fix.png',fullPage:true}); }
    await page.goto(site.origin+'/#/check');
    await $('#login-length').fill('9000');
    await $('#idle button').click();
    assert.match(await $('#problem').innerText(),/from 0 to 8,000/);
    await $('#login-length').fill('600');
    if (pictures) await $('#login-length').locator('..').screenshot({path:pictures+'/length.png'});
    await $('#idle button').click();
    await $('#over').waitFor({state:'hidden'});
    await finish($);
    assert.match(await $('#over-note').innerText(),/^Ready\./);
    await $('#open-report').click();
    await $('#fix-body').waitFor();
    assert.doesNotMatch(await $('main[data-view=fix]').innerText(),/RSA|RS256/);
    if (pictures) await page.screenshot({path:pictures+'/ways-fix.png',fullPage:true});
    await page.reload();
    await page.goto(site.origin+'/#/check');
    assert.equal(await $('#carrier').inputValue(),'sid');
    assert.equal(await $('#login-length').inputValue(),'600');
    await app.close();
    await page.goto(site.origin+'/#/libraries');
    const choose = (...files) => $('#own-files').setInputFiles(files.map(([name,text])=>({name,mimeType:'text/plain',buffer:Buffer.from(text)})));
    await choose(['requirements.txt','pyjwt==2.4.0\njoserfc==1.8.0'],['Gemfile.lock','    jwt (2.9.3)']);
    await page.waitForFunction(()=>document.querySelectorAll('.own-row').length===3);
    assert.deepEqual(await $('.own-row .state').allInnerTexts(),['Breaks','Breaks','Works']);
    assert.match(await $('#own-found').innerText(),/pyjwt 2\.4\.0[^]*Update it to 2\.5\.0 or newer/);
    if (pictures) { await page.waitForTimeout(1500); await $('#own-list').screenshot({path:pictures+'/own-list.png'}); }
    await choose(['photo.txt','x']);
    await page.waitForFunction(()=>/could not be read/.test(document.querySelector('#own-found').textContent));
  });

  await visit('setup problems and a wrong form say what to do',{},async(page,$)=>{
    const app = await both.start({port:0,jwksUrl,issuer,audience:'another-app'});
    await page.goto(site.origin+'/#/check');
    const run = async(url,expected) => {
      await $('#url').fill(url);
      await $('#idle button').click();
      await $('#problem').waitFor();
      assert.match(await $('#problem').innerText(),expected);
    };
    await run('',/name/);
    await $('#name').fill('Orders');
    await run('',/address of a page/);
    await run('http://example.com/',/must be on this computer/);
    await run('http://127.0.0.1:9/',/No app answered/);
    await run(app.url,/refused a normal test login/);
    await $('#more summary').click();
    await $('#claims').fill('{"iss":"me"}');
    await run(app.url,/cannot replace iss/);
    await $('#claims').fill('{');
    await run(app.url,/not valid JSON/);
    await $('#claims').fill('{"role":"admin"}');
    await $('#audience').fill('another-app');
    assert.match(await $('#settings').innerText(),/AUDIENCE=another-app/);
    await $('#idle button').click();
    await finish($);
    assert.match(await $('#over-note').innerText(),/^Ready\./);
    await $('[data-step=switch]').click();
    await page.waitForFunction(()=>/Orders passed the check/.test(document.querySelector('#switch-ready').textContent));
    await page.reload();
    await $('[data-step=fix]').click();
    await page.waitForFunction(()=>document.querySelector('#fix-chip').textContent==='Ready');
    await app.close();
  });

  await visit('everything works with the keyboard and without motion',{reducedMotion:'reduce'},async(page,$)=>{
    await page.goto(site.origin);
    const focused = () => page.evaluate(()=>document.activeElement.innerText || document.activeElement.id);
    const tabTo = async text => { for (let i=0;i<60;i++) { await page.keyboard.press('Tab'); if ((await focused())===text) return; } assert.fail('Cannot reach '+text); };
    await tabTo('Break a sample app yourself');
    await tabTo('Switched');
    await page.keyboard.press('Space');
    assert.deepEqual(await $('#home-apps .state').allInnerTexts(),['Can log in','Login fails','Login fails']);
    await tabTo('RSA key removed');
    await page.keyboard.press('Enter');
    assert.match(await $('#risk-answer').innerText(),/now refused/);
    await page.goto(site.origin+'/#/check');
    await tabTo('No test copy yet? Try a sample app');
    await page.keyboard.press('Enter');
    await finish($);
    await tabTo('Open the report');
    await page.keyboard.press('Enter');
    await $('#fix-body').waitFor();
    assert.equal(await focused(),'Adding the new key stops everyone logging in');
    await page.goto(site.origin+'/#/switch');
    await $('#life').focus();
    await page.keyboard.press('End');
    assert.equal(await $('#life-text').innerText(),'7 days');
    await $('#seek').focus();
    await page.keyboard.press('End');
    assert.equal(await $('#now-fake').innerText(),'Fakes are refused');
    assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
  });

  await visit('a pasted public key is attacked, broken and shown as forgeable, and a quantum-safe key passes',{reducedMotion:'reduce'},async(page,$)=>{
    await page.goto(site.origin+'/#/key');
    await $('#key-title').waitFor();
    // The weak sample has close primes, so it is factored and a login is forged.
    await $('#key-samples button').first().click();
    await $('.key-card .forged').waitFor();
    assert.equal((await $('.key-card .chip').first().innerText()).trim(),'Broken');
    assert.match(await $('.forged pre').innerText(),/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/);
    // A quantum-safe key passes.
    await $('#key-text').fill('{"kty":"AKP","alg":"ML-DSA-44","pub":"AAABBBCCCDDD"}');
    await $('#key-go').click();
    await page.waitForFunction(()=>document.querySelector('#key-result .chip')?.textContent.includes('Quantum-safe'));
    // A private key is refused, and nothing the person pastes leaves the page.
    await $('#key-text').fill('-----BEGIN PRIVATE KEY-----\nMIIsecret\n-----END PRIVATE KEY-----');
    await $('#key-go').click();
    await page.waitForFunction(()=>document.querySelector('#key-result .callout')?.textContent.match(/private key/));
    assert.ok(await wide(page));
  });

  await visit('the Docs page compares sizes, moves between its parts and opens at the plan',{reducedMotion:'reduce'},async(page,$)=>{
    await page.goto(site.origin+'/#/home');
    await $('header .links a[href="#/docs"]').click();
    await $('#docs-tabs button').nth(2).click();
    assert.equal(await $('#docs-pq').innerText(),'3,459 characters');
    await $('[data-jump=docs-papers]').click();
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'The papers behind it');
    assert.equal(await $('#docs-papers .papers li').count(),18);
    assert.equal(await page.evaluate(()=>location.hash),'#/docs');
    await page.goto(site.origin+'/#/future');
    await page.reload();
    await $('#docs-future h2').waitFor();
    assert.ok(await page.evaluate(()=>Math.abs(document.querySelector('#docs-future').getBoundingClientRect().top)<40));
    assert.ok(await wide(page));
  });

  await visit('nothing runs off a phone screen',{viewport:{width:390,height:844},reducedMotion:'reduce'},async(page,$)=>{
    for (const screen of ['home','check','sample','switch','key','docs']) {
      await page.goto(site.origin+'/#/'+screen);
      if (screen==='sample') await $('#fix-body').waitFor();
      await page.waitForTimeout(300);
      assert.ok(await wide(page),screen);
      if (pictures) await page.screenshot({path:pictures+'/'+screen+'-phone.png',fullPage:true});
    }
    await page.setViewportSize({width:320,height:700});
    for (const screen of ['home','check','sample','switch','key','docs']) { await page.goto(site.origin+'/#/'+screen); await page.waitForTimeout(200); assert.ok(await wide(page),screen+' at 320'); }
  });
  console.log(done+' browser checks passed');
} finally {
  await browser.close();
  await site.close();
}
