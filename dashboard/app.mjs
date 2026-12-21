import { setupRetirement } from './retirement.mjs';
import { setupCompatibility } from './compatibility.mjs';
const $=id=>document.getElementById(id);
const icons={
  route:'M6 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm12 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM8 5h9a3.5 3.5 0 1 1 0 7H7a3.5 3.5 0 1 0 0 7h9',
  fingerprint:'M3 12a9 9 0 0 1 18 0v3M4 17l1-2M7 9a6 6 0 0 1 11 3q0 5-2 8M9 19q2-3 2-7a1 1 0 0 1 2 0q0 6-2 9M7 12q0 3-1 5M15 11q1 3-1 7',
  key:'M14 12a5 5 0 1 0-2-2L3 19v2h4v-3h3v-2zM17 7h.1',
  layers:'m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5',
  menu:'M3 6h18M3 12h18M3 18h18',
  checks:'M9 4H5v17h14V4h-4M9 2h6v4H9zM8 13l3 3 5-6',
  server:'M4 3h16v7H4zM4 14h16v7H4zM8 6.5h.5M8 17.5h.5',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  history:'M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v6l3 2',
  play:'M6 4l13 8-13 8z',download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  upload:'M4 15v5h16v-5M12 16V3m-5 5 5-5 5 5',
  arrow:'M3 12h18m-6-6 6 6-6 6',chevron:'m6 9 6 6 6-6',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',close:'M5 5l14 14M5 19 19 5',
  sliders:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4v4m10 2v4M6 16v4',
  shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
  check:'M4 12l5 5L20 6', blocked:'M8 3h8l5 5v8l-5 5H8l-5-5V8zM8 12h8',
  trace:'M2 12h5l3-9 4 18 3-9h5',fix:'M4 12h4l4-9 2 8h6l-8 10v-7H4z',
  info:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 11v6M12 7v.5',
  list:'M8 6h12M8 12h12M8 18h12M3 6h1m-1 6h1m-1 6h1',
  back:'M21 12H3m6-6-6 6 6 6'
};
const icon=name=>`<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none"><path d="${icons[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const form=$('config'), dialog=$('modal');
const keys=['lifetimeSeconds','headerBytes','lastAllowedRollback','intermediarySeconds','resolverSeconds','cooldownSeconds','lastWarmSecond','deliverySeconds'];
const initial=configuration();
const runs=[];
let current, busy=false, tab='timeline', selected=0, filter='all',page=0,source='original';
function configuration(){
  const contract={version:1,target:'ML-DSA-44'};
  for (const k of keys) {
    const v=$(k).value.trim();
    contract[k]=!v?null:k==='deliverySeconds'?v.split(',').map(Number):Number(v);
  }
  return {contract,plan:{version:1,rollbackAt:$('rollbackAt').valueAsNumber}};
}
function load({contract,plan}){
  for (const k of keys) $(k).value=Array.isArray(contract[k])?contract[k].join(', '):contract[k]??'';
  $('rollbackAt').value=plan.rollbackAt;
  changed();
}
function changed(){
  const v=$('deliverySeconds').value.trim();
  const delays=v.split(',').map(Number);
  const valid=/^0(\s*,\s*[1-4]){0,2}$/.test(v) && delays.every((n,i)=>!i||n>delays[i-1]);
  $('deliverySeconds').setCustomValidity(v&&!valid?'Use ascending whole seconds starting with 0, for example 0, 3.':'');
  $('alert').hidden=true;
  if($('stale')) $('stale').hidden=!current || JSON.stringify(configuration())===JSON.stringify(current.config);
}
form.addEventListener('input',changed);
form.addEventListener('invalid',e=>{if($('bounds').contains(e.target)) $('bounds').open=true;},true);
form.onsubmit=e=>{e.preventDefault();$('settings').close();run();};
$('run').onclick=()=>{
  if(form.checkValidity()) form.requestSubmit();
  else {edit();form.reportValidity();}
};
$('reset').onclick=()=>load(initial);
function download(name,data){
  const text=typeof data==='string' || data instanceof Blob?data:JSON.stringify(data,null,2);
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));
  link.download='quantumshift-'+name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
async function downloadPackage(entry,button,message){
  const {original:r,advice}=entry;
  const scenario=r.scenario??'rollback';
  const request={contract:r.rules,plan:r.change,scenario,id:r.id,retest:advice.candidate?.id??null};
  button.disabled=true;
  message.textContent='Rechecking the review before export…';
  try {
    const response=await fetch('/api/package',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)
    });
    if(!response.ok) throw Error((await response.json()).error);
    const blob=await response.blob();
    if(!button.isConnected)return;
    download(scenario+'-'+r.id+'.zip',blob);
    message.textContent='Extract into an empty folder and run node replay.mjs --compare with Node '+r.node+'.';
  } catch(error) {
    message.textContent=error instanceof TypeError?'Cannot reach the local verifier.':error.message;
  } finally {button.disabled=false;}
}
$('save').onclick=()=>{if(form.reportValidity()) download('configuration.json',configuration());};
function modal(title,body) {
  $('modalTitle').textContent=title;
  $('body').innerHTML=body;
  dialog.showModal();
}
$('close').onclick=()=>dialog.close();
const nav=document.querySelector('aside');
nav.id='navigation';
function menu(open){
  nav.classList.toggle('open',open);
  $('menu').setAttribute('aria-expanded',open);
  if(open) $('work').focus();
  else if(nav.contains(document.activeElement) && matchMedia('(max-width:1060px)').matches) $('menu').focus();
}
$('menu').onclick=()=>menu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#menu')) menu(false);});
document.addEventListener('keydown',e=>{
  if(e.key==='Tab' && nav.classList.contains('open')){
    const controls=[...nav.querySelectorAll('button:enabled')];
    if(document.activeElement===controls.at(e.shiftKey?0:-1)){
      e.preventDefault();
      controls.at(e.shiftKey?-1:0).focus();
    }
  }
  if(e.key==='Escape' && nav.classList.contains('open')) {menu(false);$('menu').focus();}
});
function edit(){
  $('settings').showModal();
  $('rollbackAt').focus();
}
$('dismiss').onclick=()=>$('settings').close();
$('work').onclick=()=>{
  if(current) {tab='timeline';display();}
  window.scrollTo(0,0);
};
$('edit').onclick=$('settingsLink').onclick=edit;
function theme(light){
  document.documentElement.classList.toggle('dark',!light);
  $('theme').innerHTML=light?icon('moon')+'Dark mode':icon('sun')+'Light mode';
  try{localStorage.setItem('qs-theme',light?'light':'dark');}catch{}
}
try{theme(localStorage.getItem('qs-theme')!=='dark');}catch{theme(true);}
$('theme').onclick=()=>theme(document.documentElement.classList.contains('dark'));
$('guide').onclick=()=>modal('Verification guide',`<h3>What’s being tested?</h3>
<p>Key A signed earlier RSA sessions. B signed ML-DSA-44 sessions. Backup RSA key C is published at second 0. Your rollback time sets when C starts signing.</p>
<h3>Read the timeline</h3><p>Each cell is the outcome of the same restored login for a verifier with a different first fetch time. Pick a cell or use the arrow keys. A delayed response can leave a verifier unaware of C even after the intermediary refreshes.</p>
<h3>Set coverage</h3><p>TTL means time to live. The last warm-up limits when a response may finish. Leave a timing bound blank when unknown. Missing evidence prevents a ready verdict.</p>
<h3>Check compatibility</h3><p>Request size compares the same synthetic login across three URLs. Key identity checks whether old and new sessions survive a change of public keys. Each view exports its own evidence and leaves the rollback verdict unchanged.</p>
<h3>Scope</h3><p>Local HTTP and real signatures run against synthetic identities. Key delivery and time are simulated. The tool never modifies a deployment. Run history is kept in this tab until reload.</p>`);
function badge(r) {
  return `<span class="badge ${r.verdict}">${icon(r.verdict==='READY'?'check':r.verdict==='BLOCKED'?'blocked':'info')}${r.verdict==='READY'?'Ready for review':r.verdict==='BLOCKED'?'Blocked':'Incomplete'}</span>`;
}
$('history').onclick=()=>{
  modal('Run history',`<p>Last 10 runs in this tab. Opening a run replaces unsaved inputs.</p>`+
    runs.map(({original:r,time},i)=>`<button class="entry" data-run="${i}">${badge(r)}<strong>${r.change.rollbackAt} s</strong><span>${r.failures} mismatches</span><code>${time}</code></button>`).join(''));
  $('body').querySelectorAll('[data-run]').forEach(b=>b.onclick=()=>{
    dialog.close(); show(runs[b.dataset.run]);load(current.config);
  });
};
async function run(first=false) {
  if(busy) return;
  busy=true;
  const config=first?initial:configuration();
  const controls=[...form.elements,$('run'),$('settingsLink'),$('import'),$('edit'),$('history'),$('retire'),$('sizeCheck'),$('identityCheck')];
  for(const el of controls) el.disabled=true;
  if (!first) window.scrollTo(0,0);
  $('alert').hidden=true;
  $('run').innerHTML='<span class="spin"></span>Verifying…';
  $('view').setAttribute('aria-busy','true');
  try {
    const res=await fetch(first?'/api/example':'/api/review',first?{}:{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(config)
    });
    const data=await res.json();
    if(!res.ok) throw Error(data.error);
    const entry={...data,config:{contract:data.original.rules,plan:data.original.change},time:new Date().toLocaleTimeString('en-GB')};
    runs.unshift(entry);
    if(runs.length>10) runs.pop();
    $('count').textContent=runs.length;
    $('online').textContent='Local engine';
    $('node').textContent='Node '+entry.original.node;
    $('online').classList.add('live');
    show(entry);
    if(first) load(entry.config);
  } catch(error) {
    if(!current || error instanceof TypeError){
      $('online').textContent='Check engine';
      $('online').classList.remove('live');
    }
    $('alert').textContent=error instanceof TypeError?'Cannot reach the local engine. Restart npm run dashboard.':error.message;
    $('alert').hidden=false;
    if(!current) $('view').innerHTML='<div class="panel empty">No completed verification. Check the inputs and run again.</div>';
  } finally {
    $('view').removeAttribute('aria-busy');
    for(const el of controls) el.disabled=false;
    $('run').innerHTML=icon('play')+'Run verification';
    busy=false;
  }
}
// Accept only the supported numeric configuration. No markup, secrets or server file paths.
function parseConfig(text) {
  const data=JSON.parse(text);
  const valid=(o,allowed)=>o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).every(k=>allowed.includes(k));
  const {contract,plan}=configuration();
  const bundle=valid(data,['contract','plan']) && data.contract && data.plan;
  const owner=bundle?data.contract:data.target?data:contract;
  const change=bundle?data.plan:data.target?plan:data;
  if(!valid(owner,['version','target',...keys]) || owner.version!==1 || owner.target!=='ML-DSA-44' ||
    !valid(change,['version','rollbackAt']) || change.version!==1) throw Error('Expected a version 1 ML-DSA-44 contract, plan or combined file.');
  for(const k of [...keys,'rollbackAt']) {
    const value=k==='rollbackAt'?change[k]:owner[k];
    if(value==null && !['rollbackAt','lifetimeSeconds','headerBytes'].includes(k)) continue;
    if(k==='deliverySeconds'){
      if(!Array.isArray(value)||value.length<1||value.length>3||value[0]!==0||
         value.some((v,i)=>!Number.isInteger(v)||v>4||(i&&v<=value[i-1]))) throw Error('Use 1–3 ascending delays beginning with 0, up to 4 seconds.');
    } else if(!Number.isInteger(value)||value<Number($(k).min)||value>Number($(k).max))
      throw Error(k+' must be an integer from '+$(k).min+' to '+$(k).max+'.');
  }
  return {contract:owner,plan:change};
}
$('import').onclick=()=>{
  modal('Import configuration',`<p>Choose a version 1 contract, plan or combined JSON. A single file replaces only its own fields. Use synthetic settings and never include credentials.</p>
  <input id="file" type="file" accept=".json,application/json" aria-label="Configuration JSON file">
  <textarea id="paste" aria-label="Paste JSON" spellcheck="false" placeholder="Paste JSON here"></textarea>
  <p id="problem" role="alert"></p>
  <div class="row"><button id="sample">Insert example</button><button class="primary" id="load">Load into editor</button></div>`);
  $('sample').onclick=()=>{$('paste').value=JSON.stringify(initial,null,2);$('problem').textContent='';};
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    if(!file)return;
    $('paste').value='';
    if(file.size>32768){$('problem').textContent='Select a file up to 32 KiB.';return;}
    try{$('paste').value=await file.text();$('problem').textContent='';}
    catch{$('problem').textContent='Could not read this file.';}
  };
  $('load').onclick=()=>{
    try{
      if($('paste').value.length>32768)throw Error('Maximum input is 32 KiB.');
      load(parseConfig($('paste').value));dialog.close();edit();
    }catch(err){$('problem').textContent=err.name==='SyntaxError'?'Invalid JSON. Check quotes, brackets and commas.':err.message;}
  };
};
const histories=r=>r.rows.filter(x=>x.name==='restored' && x.firstRead!==null);
const failed=x=>x.actual!==x.expected;
function explainChange(entry){
  const {original:r,advice:{candidate:c,evidence:e}}=entry;
  const {limiting:x,retested:y}=e;
  modal('Why '+e.earliest+' seconds?',`
    <h3>Last consumer to recover · Row ${x.row}</h3>
    <p>The consumer fetched ${x.ids} at ${x.firstRead}s. Delivery took ${x.delivery}s, so its timers started at ${x.installedAt}s.
    At ${x.at}s the fresh consumer passed. This one made ${x.lookups} lookups and received HTTP ${x.status}.</p>
    <div class="bound"><strong>${x.installedAt}s + ${e.retrySeconds}s = ${e.earliest}s</strong>
    <span>Within the ${e.deadline}s deadline</span></div>
    <p>Refresh becomes possible at the earlier of cache expiry (${r.rules.resolverSeconds}s) and cooldown (${r.rules.cooldownSeconds}s).
    This bound uses modeled whole seconds.</p>
    <h3>One proposed change</h3>
    <pre class="scheduleDiff"><span class="bad">- rollbackAt = ${r.change.rollbackAt}</span>
<span class="good">+ rollbackAt = ${c.change.rollbackAt}</span></pre>
    <p>The same history made ${y.lookups} lookup${y.lookups===1?'':'s'} and returned HTTP ${y.status} with ${y.ids}.
    All ${c.histories} histories and ${c.policy.passed} policy controls passed under the same contract.</p>
    <h3>Retest · <code>${c.id}</code></h3>
    <p>Preview only. Download the plan for review or use the brief with your coding assistant. Nothing is sent automatically.</p>
    <button id="saveRetest" class="entry">${icon('download')}Retested plan · JSON</button>
    <button id="saveBrief" class="entry">${icon('download')}Review brief · Markdown</button>`);
  $('saveRetest').onclick=()=>download('retested.json',c.change);
  $('saveBrief').onclick=()=>download('review-brief.md',entry.brief);
}
function show(entry) {
  current=entry;
  const {original:r,advice:{candidate:c}}=entry;
  const misses=histories(r).filter(failed);
  const preferred=misses.find(x=>x.firstRead===50 && x.delivery===0)??misses[0];
  selected=Math.max(0,histories(r).indexOf(preferred));
  tab='timeline'; source='original';filter='all';page=0;
  const n=histories(r).length, accepted=n-misses.length;
  const percent=n?Math.round(1000*accepted/n)/10:null;
  $('verdict').innerHTML=badge(r);
  $('export').disabled=$('results').disabled=false;
  $('view').innerHTML=`<p id="stale" hidden>Configuration changed. Run verification to update these results.</p>
    <div class="overview">
      <section class="panel outcomes">
        <div class="row"><h2>Restored logins</h2><span>Rollback at ${r.change.rollbackAt}s</span></div>
        <div class="distribution">
          <div class="ring">
            <svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke-width="11">
              <circle class="${misses.length?'denied':''}" cx="60" cy="60" r="54"/>
              ${n?`<circle class="accepted" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="${percent} 100" transform="rotate(-90 60 60)"/>`:''}
            </svg>
            <strong>${n?percent+'%':'—'}</strong>${n?'Accepted':'No data'}
          </div>
          <div class="numbers">
            <div><span class="dot"></span>Accepted <b>${n?accepted:'—'}</b></div>
            <div><span class="dot miss"></span>Denied <b>${n?misses.length:'—'}</b></div>
            <div>Total histories <b>${n}</b></div>
          </div>
        </div>
        <div class="totals">
          <button id="allRows"><b>${r.rows.length}</b> checks</button>
          <button id="errors"><b class="${r.failures?'bad':''}">${r.failures}</b> mismatches</button>
          <span><b>${r.grants}</b> unexpected grants</span>
        </div>
      </section>
      <section class="panel recommendation">
        <h2>${icon(c?'fix':'info')}${c?'Suggested rollback':'Review notes'}</h2>
        <div id="advice"></div>
      </section>
    </div>
    <section class="panel plot">
      <div class="row plothead"><div class="tabs">
        <button id="timeline">${icon('trace')}Key fetch timeline</button><button id="checks">${icon('list')}Checks</button></div>
        <div id="key"><span class="dot"></span>Pass<span class="dot miss"></span>Mismatch</div>
      </div>
      <div id="graph"></div>
    </section>
    <div class="row reviewid"><span>Review <code>${r.id}</code></span><span>Verified at ${entry.time}</span></div>`;
  function openChecks(which) {
    source='original';filter=which;page=0;tab='checks';display();
    $('checks').focus({preventScroll:true});
    $('graph').parentElement.scrollIntoView({block:'start'});
  }
  $('results').onclick=$('allRows').onclick=()=>openChecks('all');
  $('errors').onclick=()=>openChecks('errors');
  $('export').onclick=()=>{
    modal('Export this review',`<p>Files reflect the selected run. Unsaved editor changes are excluded.</p>
    <button class="entry" id="portable">${icon('download')}Offline regression package · ZIP</button>
    <p id="packageStatus" role="status">Includes the runner and reviewed plans. Requires Node ${r.node}.</p>
    <button class="entry" id="evidence">${icon('download')}Verification evidence · JSON</button>
    <button class="entry" id="brief">${icon('download')}Review brief · Markdown</button>
    <button class="entry" id="owner">${icon('download')}Owner contract · JSON</button>
    <button class="entry" id="proposal">${icon('download')}Submitted plan · JSON</button>
    <button class="entry" id="regression">${icon('download')}Regression test · MJS</button>
    <p>The MJS test needs the QuantumShift checkout. Set QS_PLAN to a plan file and run it from the project root.</p>`);
    $('portable').onclick=()=>downloadPackage(entry,$('portable'),$('packageStatus'));
    $('evidence').onclick=()=>download('evidence.json',{original:r,advice:entry.advice});
    $('brief').onclick=()=>download('review-brief.md',entry.brief);
    $('owner').onclick=()=>download('contract.json',r.rules);
    $('proposal').onclick=()=>download('plan.json',r.change);
    $('regression').onclick=()=>download('regression.test.mjs',entry.regression);
  };
  if(c) {
    $('advice').innerHTML=`<div class="compare">${r.change.rollbackAt}s ${icon('arrow')} <span>${c.change.rollbackAt}s</span></div>
    <p>The last affected consumer installed its keys at ${entry.advice.evidence.limiting.installedAt}s and needed ${entry.advice.evidence.retrySeconds}s before retrying.</p>
    <div class="retested ${c.verdict==='READY'?'good':'bad'}">${icon(c.verdict==='READY'?'check':'blocked')}
      ${c.missing.length?'Retest missing evidence · '+c.missing.join(', '):c.rows.length-c.failures+' of '+c.rows.length+' checks passed on retest'}</div>
    <div class="reviewActions"><button id="explain">Why ${c.change.rollbackAt}s?</button>
    <button id="try">Load retest ${icon('arrow')}</button></div>`;
    $('explain').onclick=()=>explainChange(entry);
    $('try').onclick=()=>{if(!busy){load({contract:c.rules,plan:c.change});edit();}};
  } else {
    $('advice').innerHTML=`<div class="note">${badge(r)}</div><p></p><button id="revise">Review settings ${icon('arrow')}</button>`;
    $('revise').onclick=()=>{if(!busy)edit();};
    $('advice').querySelector('p').textContent=r.change.rollbackAt>r.rules.lastAllowedRollback && r.rules.lastAllowedRollback!==null
      ? 'The submitted rollback exceeds the owner deadline of '+r.rules.lastAllowedRollback+' s.'
      :entry.advice.reason;
  }
  $('timeline').onclick=()=>{tab='timeline';display();};
  $('checks').onclick=()=>{tab='checks';display();};
  display();
  changed();
}
function display(){
  for(const k of ['timeline','checks']) $(k).setAttribute('aria-pressed',tab===k);
  $('work').classList.toggle('on',tab==='timeline');
  $('results').classList.toggle('on',tab==='checks');
  $('key').hidden=tab!=='timeline';
  if(tab==='checks') return table();
  const {original:r,advice:{candidate:c}}=current;
  const list=histories(r);
  if(!list.length){
    $('graph').innerHTML='<div class="empty"></div>';
    $('graph').firstChild.textContent='Missing evidence · '+r.missing.join(', ');
    return;
  }
  function lanes(run,title){
    const lines=run.rules.deliverySeconds.map(d=>{
      const buttons=histories(run).map((x,i)=>{
        if(x.delivery!==d)return '';
        const hint=`${title} · Fetch ${x.firstRead}s · Delay ${d}s · HTTP ${x.status} · ${failed(x)?'Mismatch':'Pass'}`;
        return `<button data-event="${i}" tabindex="-1" class="cell ${failed(x)?'miss':''}" aria-label="${hint}" title="${hint}"></button>`;
      }).join('');
      return `<div class="lane"><span>${d===0?'No delay':'+'+d+'s delay'}</span><div class="sequence">${buttons}${'<i></i>'.repeat(d)}</div></div>`;
    }).join('');
    return `<div class="track"><div class="trackname">${title} <b>${run.change.rollbackAt}s</b></div><div class="lanes">${lines}</div></div>`;
  }
  const last=r.rules.lastWarmSecond;
  const ticks=Array.from({length:Math.min(last+1,6)},(_,i)=>Math.round(i*last/Math.min(5,last||1)));
  $('graph').innerHTML=`<div class="mapscroll"><div class="map">${lanes(r,'Submitted')}${c?lanes(c,'Retested'):''}
    <div class="axis">${ticks.map(t=>`<span>${t}s</span>`).join('')}</div></div></div><div id="inspect"></div>`;
  const cells=[...$('graph').querySelectorAll('.cell')];
  for(const b of cells){
    b.onclick=()=>select(+b.dataset.event);
    b.onkeydown=e=>{
      const move={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
      if(!move)return;
      e.preventDefault();
      let next=cells[cells.indexOf(b)+move];
      if(['ArrowUp','ArrowDown'].includes(e.key)){
        const lanes=[...$('graph').querySelectorAll('.sequence')];
        const line=lanes[lanes.indexOf(b.parentElement)+move];
        next=line?.children[list[b.dataset.event].firstRead];
        if(!next?.matches('button'))return;
      }
      if(next){next.click();next.focus();}
    };
  }
  select(selected);
}
function select(i){
  selected=i;
  const {original:r,advice:{candidate:c}}=current;
  const x=histories(r)[i], y=c?histories(c)[i]:null;
  for(const cell of $('graph').querySelectorAll('.cell')){
    const active=+cell.dataset.event===i;
    cell.setAttribute('aria-pressed',String(active));
    cell.tabIndex=active?0:-1;
  }
  const problem=x.actual==='ERR_JWKS_NO_MATCHING_KEY'&&!x.lookups;
  const retry=x.installedAt+Math.min(r.rules.resolverSeconds,r.rules.cooldownSeconds);
  const detail=problem?'No new lookup until '+retry+'s. The verifier still lacks backup key C.':x.status===431?'The HTTP limit stopped verification.':
    x.actual==='accepted'?'The verifier accepted the restored login.':x.actual;
  $('inspect').innerHTML=`<div class="row"><strong><button class="plain" id="earlier" aria-label="Previous fetch" ${i===0?'disabled':''}>${icon('back')}</button>
    <button class="plain" id="later" aria-label="Next fetch" ${i===histories(r).length-1?'disabled':''}>${icon('arrow')}</button>
    First fetch ${x.firstRead}s · ${x.delivery}s delay</strong>
    <div class="status"><code class="${failed(x)?'bad':'good'}">HTTP ${x.status}</code>${y?icon('arrow')+
      '<code class="'+(failed(y)?'bad':'good')+'">HTTP '+y.status+'</code>':''}</div></div>
    <p>${detail} ${x.installedAt===null?'':`Keys ${x.ids.split('').join(', ')} installed at ${x.installedAt}s.`}</p>`;
  for(const [id,offset] of [['earlier',-1],['later',1]]) $(id).onclick=()=>{
    select(i+offset);
    $(id).focus({preventScroll:true});
  };
}
function table(){
  const {original,advice:{candidate}}=current;
  const r=source==='original'?original:candidate;
  const rows=r.rows.filter(x=>filter==='policy'?x.policyControl:filter==='all'||failed(x));
  const last=Math.max(0,Math.ceil(rows.length/9)-1);
  const data=rows.slice(page*9,page*9+9).map(x=>`<tr><td>${x.name}${x.name==='expired'?' · '+x.cohort:''}</td><td>${x.firstRead??'–'}</td>
    <td>${x.delivery??'–'}</td><td>${x.at}</td><td>${x.status??'–'}</td>
    <td class="${failed(x)?'bad':'good'}">${failed(x)?'Mismatch':'Pass'}</td>
    <td>${x.expected}${x.expectedClaim?' · '+x.expectedClaim:''}</td><td>${x.actual}${x.claim?' · '+x.claim:''}</td></tr>`).join('');
  $('graph').innerHTML=`<div class="tabletools row">
    <select id="source" aria-label="Plan"><option value="original">Submitted</option>${candidate?'<option value="candidate">Retested</option>':''}</select>
    <select id="filter" aria-label="Check filter"><option value="all">All checks</option><option value="errors">Mismatches only</option><option value="policy">Policy controls</option></select>
    <span>${filter==='policy' ? (r.policy ? r.policy.passed+'/'+r.policy.required+' passed' : 'Unmeasured') : rows.length+' checks'}</span></div>
    <div class="scroll"><table><thead><tr><th>Check</th><th>Fetch (s)</th><th>Delay (s)</th><th>At (s)</th><th>HTTP</th><th>Result</th><th>Expected</th><th>Observed</th></tr></thead><tbody>${data}</tbody></table></div>
    ${!rows.length?'<p class="empty">No checks match this view.</p>':''}
    <div class="row paging"><button id="prev" ${page?'':'disabled'}>Previous</button><span>${page+1} / ${last+1}</span>
    <button id="next" ${page===last?'disabled':''}>Next</button></div>`;
  $('source').value=source;
  $('filter').value=filter;
  $('source').onchange=e=>{source=e.target.value;page=0;table();};
  $('filter').onchange=e=>{filter=e.target.value;page=0;table();};
  $('prev').onclick=()=>{page--;table();};
  $('next').onclick=()=>{page++;table();};
}
setupRetirement({$,badge,download,downloadPackage});
setupCompatibility({$,badge,download,icon});
run(true);
