const $=id=>document.getElementById(id);
const icons={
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
form.onsubmit=e=>{e.preventDefault();run();};
$('reset').onclick=()=>load(initial);
function download(name,data){
  const text=typeof data==='string'?data:JSON.stringify(data,null,2);
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));
  link.download='quantumshift-'+name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
$('save').onclick=()=>{if(form.reportValidity()) download('configuration.json',configuration());};
function modal(title,body) {
  $('modalTitle').textContent=title;
  $('body').innerHTML=body;
  dialog.showModal();
}
$('close').onclick=()=>dialog.close();
$('work').onclick=()=>window.scrollTo(0,0);
$('edit').onclick=()=>$('rollbackAt').focus();
function theme(light){
  document.documentElement.classList.toggle('light',light);
  $('theme').innerHTML=icon(light?'moon':'sun');
  try{localStorage.setItem('qs-theme',light?'light':'dark');}catch{}
}
try{theme(localStorage.getItem('qs-theme')==='light');}catch{}
$('theme').onclick=()=>theme(!document.documentElement.classList.contains('light'));
$('guide').onclick=()=>modal('Verification guide',`<h3>What’s being tested?</h3>
<p>Key A signed earlier RSA sessions. B signed ML-DSA-44 sessions. Backup RSA key C is published at second 0. Your rollback time sets when C starts signing.</p>
<h3>Read the timeline</h3><p>Each cell is the outcome of the same restored login for a verifier with a different first fetch time. Pick a cell or use the arrow keys. A delayed response can leave a verifier unaware of C even after the intermediary refreshes.</p>
<h3>Set coverage</h3><p>TTL means time to live. The last warm-up limits when a response may finish. Leave a timing bound blank when unknown. Missing evidence prevents a ready verdict.</p>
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
  const controls=[...form.elements,$('import'),$('edit'),$('history')];
  for(const el of controls) el.disabled=true;
  if (!first && window.innerWidth<=880) window.scrollTo(0,0);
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
    $('online').classList.add('live');
    show(entry);
    if(first) load(entry.config);
  } catch(error) {
    $('online').textContent='Check engine';
    $('online').classList.remove('live');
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
      load(parseConfig($('paste').value));dialog.close();$('rollbackAt').focus();
    }catch(err){$('problem').textContent=err.name==='SyntaxError'?'Invalid JSON. Check quotes, brackets and commas.':err.message;}
  };
};
const histories=r=>r.rows.filter(x=>x.name==='restored' && x.firstRead!==null);
const failed=x=>x.actual!==x.expected;
function show(entry) {
  current=entry;
  const {original:r,advice:{candidate:c}}=entry;
  const misses=histories(r).filter(failed);
  const preferred=misses.find(x=>x.firstRead===50 && x.delivery===0)??misses[0];
  selected=Math.max(0,histories(r).indexOf(preferred));
  tab='timeline'; source='original';filter='all';page=0;
  const stats=[['Checks',r.rows.length],['Histories',r.histories],['Denials',r.denials],['Grants',r.grants]];
  $('view').innerHTML=`<p id="stale" hidden>Inputs changed. The results below still belong to the previous configuration.</p>
    <section class="panel overview">
      <div class="row"><h2>Verification results ${badge(r)}</h2>
        <button id="export" class="quiet">${icon('download')}Export${icon('chevron')}</button></div>
      <div class="stats">${stats.map(([k,v],i)=>`<div><span>${i>1?'Unexpected ':''}${k.toLowerCase()}</span><strong class="${i>1&&v?'bad':''}">${v}</strong></div>`).join('')}</div>
    </section>
    <section class="panel plot">
      <div class="row plothead"><div class="tabs">
        <button id="timeline">${icon('trace')}Key fetch timeline</button><button id="checks">${icon('list')}Checks</button></div>
        <div id="key"><span class="dot"></span>Pass<span class="dot miss"></span>Mismatch</div>
      </div>
      <div id="graph"></div>
    </section>
    <section class="panel recommendation">
      <div class="row"><h2>${icon('fix')}${c?'Suggested rollback':'Review notes'}</h2>${c?badge(c):''}</div>
      <div id="advice"></div>
    </section>
    <div class="row reviewid"><code>Review ${r.id}</code><span>${r.node} · ${entry.time}</span></div>`;
  $('export').onclick=()=>{
    modal('Export this review',`<p>Files reflect the selected run. Unsaved editor changes are excluded.</p>
    <button class="entry" id="evidence">${icon('download')}Verification evidence · JSON</button>
    <button class="entry" id="owner">${icon('download')}Owner contract · JSON</button>
    <button class="entry" id="proposal">${icon('download')}Submitted plan · JSON</button>
    <button class="entry" id="regression">${icon('download')}Regression test · MJS</button>
    <p>The test needs the QuantumShift runner. Set QS_PLAN to a plan file and run it from the project root.</p>`);
    $('evidence').onclick=()=>download('evidence.json',{original:r,advice:entry.advice});
    $('owner').onclick=()=>download('contract.json',r.rules);
    $('proposal').onclick=()=>download('plan.json',r.change);
    $('regression').onclick=()=>download('regression.test.mjs',entry.regression);
  };
  $('advice').innerHTML=c?`<div class="row compare"><div><strong>${r.change.rollbackAt}s ${icon('arrow')} <span>${c.change.rollbackAt}s</span></strong>
    <p>${c.failures} of ${c.rows.length} checks failed on retest. Owner requirements stayed fixed.</p></div>
    <button id="try">Load retest${icon('arrow')}</button></div>`:`<p></p>`;
  if(c) $('try').onclick=()=>{
    if(!busy){load({contract:c.rules,plan:c.change});$('rollbackAt').focus();}
  };
  else $('advice').firstChild.textContent=r.change.rollbackAt>r.rules.lastAllowedRollback && r.rules.lastAllowedRollback!==null
    ? 'The submitted rollback exceeds the owner deadline of '+r.rules.lastAllowedRollback+' s.'
    :entry.advice.reason;
  $('timeline').onclick=()=>{tab='timeline';display();};
  $('checks').onclick=()=>{tab='checks';display();};
  display();
  changed();
}
function display(){
  for(const k of ['timeline','checks']) $(k).setAttribute('aria-pressed',tab===k);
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
        const hint=`${title} · Fetch ${x.firstRead}s · Delay ${d}s · HTTP ${x.status}`;
        return `<button data-event="${i}" tabindex="-1" class="cell ${failed(x)?'miss':''}" aria-label="${hint}" title="${hint}"></button>`;
      }).join('');
      return `<div class="lane"><span>${d===0?'No delay':'+'+d+'s delay'}</span><div class="sequence">${buttons}${'<i></i>'.repeat(d)}</div></div>`;
    }).join('');
    return `<div class="track"><div class="trackname">${title} <b>${run.change.rollbackAt}s</b></div><div class="lanes">${lines}</div></div>`;
  }
  const last=r.rules.lastWarmSecond;
  const ticks=Array.from({length:Math.min(last+1,6)},(_,i)=>Math.round(i*last/Math.min(5,last||1)));
  $('graph').innerHTML=`<div class="map">${lanes(r,'Submitted')}${c?lanes(c,'Retested'):''}
    <div class="axis">${ticks.map(t=>`<span>${t}s</span>`).join('')}</div></div><div id="inspect"></div>`;
  const cells=[...$('graph').querySelectorAll('.cell')];
  for(const b of cells){
    b.onclick=()=>select(+b.dataset.event);
    b.onkeydown=e=>{
      const move={ArrowLeft:-1,ArrowRight:1,ArrowUp:-(last+1),ArrowDown:last+1}[e.key];
      if(!move)return;
      e.preventDefault();
      const next=cells[cells.indexOf(b)+move];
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
  const rows=r.rows.filter(x=>filter==='all'||failed(x));
  const last=Math.max(0,Math.ceil(rows.length/9)-1);
  const data=rows.slice(page*9,page*9+9).map(x=>`<tr><td>${x.name}</td><td>${x.firstRead??'–'}</td>
    <td>${x.delivery??'–'}</td><td>${x.at}</td><td>${x.status??'–'}</td>
    <td class="${failed(x)?'bad':'good'}">${failed(x)?'Mismatch':'Pass'}</td>
    <td>${x.expected}</td><td>${x.actual}</td></tr>`).join('');
  $('graph').innerHTML=`<div class="tabletools row">
    <select id="source" aria-label="Plan"><option value="original">Submitted</option>${candidate?'<option value="candidate">Retested</option>':''}</select>
    <select id="filter" aria-label="Check filter"><option value="all">All checks</option><option value="errors">Mismatches only</option></select>
    <span>${rows.length} checks</span></div>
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
run(true);
