const bytes=n=>n.toLocaleString('en-US')+' B';
const routes={root:'Root',admin:'Short path',deep:'Deep link'};

function renderSize(r,badge){
  const target=r.rows.filter(x=>x.alg==='ML-DSA-44' && x.mode==='both');
  const deep=target.find(x=>x.route==='deep');
  const rejected=target.filter(x=>x.status===431);
  const max=Math.max(r.cap,deep.parserBytes)*1.04;
  const percent=n=>(n/max*100).toFixed(3)+'%';
  const bars=target.map(x=>{
    const label=x.status===431?'Blocked':'Reached verifier';
    return `<div class="pathBar">
      <span>${routes[x.route]}<small>${x.pathBytes} B URL</small></span>
      <svg width="100%" height="24" aria-hidden="true">
        <rect y="6" height="12" width="100%" fill="var(--line)" rx="3"/>
        <rect y="6" height="12" width="${percent(x.parserBytes)}" fill="var(--${x.status===204?'pass':'fail'})" rx="3"/>
        <line x1="${percent(r.cap)}" x2="${percent(r.cap)}" y1="0" y2="24" stroke="var(--ink)" stroke-width="2"/>
      </svg>
      <b>${bytes(x.parserBytes)}</b>
      <span class="${x.status===204?'good':'bad'}" title="${label}">HTTP ${x.status}</span>
    </div>`;
  }).join('');
  const observed=r.rows.filter(x=>x.probe==='login');
  const predicted=observed.filter(x=>x.parserFit===x.entered).length;
  const table=[
    ['RS256 · both','RS256','both'],['ML-DSA-44 · both','ML-DSA-44','both'],
    ['Assertion only','ML-DSA-44','header'],['Cookie only','ML-DSA-44','cookie']
  ].map(([label,alg,mode])=>{
    const cells=observed.filter(x=>x.alg===alg && x.mode===mode).map(x=>
      `<td class="${x.status===204?'good':'bad'}">${x.status}<small>${bytes(x.parserBytes)}</small></td>`).join('');
    return `<tr><th scope="row">${label}</th>${cells}</tr>`;
  }).join('');
  const insight=rejected.length
    ? `${rejected.length} of 3 paths stopped before authentication.`
    : 'All three paths reached authentication.';
  const advice=!r.controlsReady?'Resolve the failed controls before reviewing this configuration.':rejected.length && r.headerOnlyReady
    ? 'The assertion alone passed all three paths. Ask the gateway owner whether the duplicate cookie is required on this hop before changing forwarding.'
    : rejected.length?'The assertion alone did not pass all required checks. Review the request budget with the gateway owner.'
      :'No request size change is indicated for these paths.';
  return `<div class="row"><h3>ML-DSA-44 · Assertion and cookie</h3>${badge(r)}</div>
    <p>${insight} The marker shows the ${bytes(r.cap)} limit. The parser rejects totals at or above it.</p>
    <div class="pathBars">${bars}</div>
    <div class="explanation"><strong>Deep link · ${bytes(deep.fieldBytes)} of fields + ${bytes(deep.pathBytes)} of URL = ${bytes(deep.parserBytes)}</strong>
      <span class="${deep.parserFit?'good':'bad'}">${deep.parserBytes===r.cap?'At limit':bytes(Math.abs(deep.parserBytes-r.cap))+(deep.parserFit?' below limit':' over limit')}</span>
      <p>Serialized headers alone use ${bytes(deep.bytes)}. That check predicts ${deep.headersFit?'a fit':'a block'}. Counting fields and URL matched ${predicted} of ${observed.length} parser decisions.</p>
    </div>
    <table aria-label="HTTP status and parser bytes by delivery mode">
      <thead><tr><th>Delivery</th><th>Root</th><th>Short path</th><th>Deep link</th></tr></thead><tbody>${table}</tbody>
    </table>
    <p>${advice}</p>
    <p class="${r.controlsReady?'good':'bad'}">${r.controlsReady?'Assertion only · Wrong audience and expiry were rejected for the expected reasons.':'Authentication controls failed or did not reach the verifier. Inspect the JSON evidence.'}</p>`;
}

const notes={
  reused:['Same ID, different public key','A public-key comparison flags this replacement even though the ID stayed the same. Refresh lets the next session through and breaks both original sessions. Stop and confirm the intended signing identity with the key owner.'],
  retained:['Signing identity preserved','The signer kept its original key. All three sessions should work with either snapshot. This is the unchanged restart control.'],
  rotation:['New ID, old snapshot','Both keys are present in the new snapshot. The cached verifier still lacks the next key. Confirm approval, publish both keys and verify consumer readiness before switching issuance.']
};

function renderIdentity(r,c,badge){
  const [title,note]=notes[c.scenario];
  const cell=value=>{
    const text=value==='accepted'?'Accepted':value==='ERR_JWKS_NO_MATCHING_KEY'?'Key missing':
      value==='ERR_JWS_SIGNATURE_VERIFICATION_FAILED'?'Signature failed':'Denied';
    return `<td class="${value==='accepted'?'good':'bad'}" title="${value}">${text}</td>`;
  };
  const matrix=c.rows.map(x=>`<tr><th scope="row">${x.issuer==='next'?'Next':'Original'} · ${x.at}s</th>
    ${cell(x.cached)}${cell(x.fresh)}${cell(x.refreshed)}</tr>`).join('');
  return `<div class="row"><h3>${title}</h3>${badge(c)}</div>
    <p>ML-DSA-44 · Verified at ${r.verifiedAt}s. Each row uses the same signed session across all three checks.</p>
    <div class="identityFacts">
      <div>Key ID<strong>${c.sameId?'Unchanged':'Distinct'}</strong></div>
      <div>Public key<strong class="${c.conflict?'bad':''}">${c.sameMaterial?'Unchanged':'Changed'}</strong></div>
      <div>After refresh<strong class="${c.overlapReady?'good':'bad'}">${c.rows.filter(x=>x.refreshed==='accepted').length} of 3 accepted</strong></div>
    </div>
    <table aria-label="Session verification by public-key snapshot">
      <thead><tr><th>Issued by</th><th>Cached</th><th>Fresh</th><th>After refresh</th></tr></thead>
      <tbody>${matrix}</tbody>
    </table>
    <p>Cached uses the original snapshot. Fresh starts with the next snapshot. The final column shows the cached verifier after an explicit refresh.</p>
    <div class="explanation"><strong>${c.conflict?'Key identity conflict':c.cachedReady?'Restart control':'Check before issuing'}</strong><p>${note}</p></div>
    <p>The two sessions issued at 63s isolate the signer change. The experiment sets the snapshots directly and measures no propagation time.</p>`;
}

export function setupCompatibility({$,badge,download,icon}){
  const dialog=$('compatibility'),result=$('compatResult'),form=$('sizeForm');
  const buttons=[...$('identityCases').querySelectorAll('button')];
  let evidence,request=0;
  function clear(){
    evidence=null;
    $('compatExport').disabled=true;
    $('compatSource').textContent='Local synthetic fixture';
  }
  function showCase(name){
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.case===name));
    result.innerHTML=renderIdentity(evidence,evidence.cases.find(c=>c.scenario===name),badge);
  }
  for(const b of buttons)b.onclick=()=>showCase(b.dataset.case);
  form.oninput=()=>{
    clear();
    result.textContent='Test paths to update the results for these settings.';
  };
  async function run(size){
    clear();
    const current=++request;
    const input=size?{scenario:'size',profile:$('profile').value,cap:$('parserLimit').valueAsNumber}:{scenario:'identity'};
    const controls=[...form.elements,...buttons];
    for(const b of controls)b.disabled=true;
    result.textContent='Running local compatibility checks…';
    try{
      const res=await fetch('/api/compatibility',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)
      });
      const data=await res.json();
      if(current!==request)return;
      if(!res.ok)throw Error(data.error);
      evidence=data;
      if(size)result.innerHTML=renderSize(data,badge);
      else showCase('reused');
      $('compatSource').textContent=(size?'Local HTTP · Synthetic profile':'Simulated snapshots')+' · '+data.id;
      $('compatExport').disabled=false;
    }catch(err){
      if(current===request)result.textContent=err instanceof TypeError?'Cannot reach the local verifier.':err.message;
    }finally{
      if(current===request)for(const b of controls)b.disabled=false;
    }
  }
  function open(size){
    $('compatTitle').innerHTML=size?icon('route')+'Request size':icon('fingerprint')+'Key identity';
    form.hidden=!size;
    $('identityCases').hidden=size;
    dialog.showModal();
    $('compatScroll').scrollTop=0;
    if(size && !form.checkValidity())form.reset();
    run(size);
  }
  form.onsubmit=e=>{e.preventDefault();run(true);};
  $('sizeCheck').onclick=()=>open(true);
  $('identityCheck').onclick=()=>open(false);
  $('compatExport').onclick=()=>{if(evidence)download(evidence.scenario+'-'+evidence.id+'.json',evidence);};
  $('compatClose').onclick=()=>dialog.close();
}
