export function setupRetirement({$,badge,download,downloadPackage}) {
  const dialog=$('retirement'),form=$('retireForm'),result=$('retireResult');
  const number=id=>$(id).value===''?null:$(id).valueAsNumber;
  const last=$('lastIssuedAt');
  let evidence;
  function reset(){
    evidence=undefined;
    result.replaceChildren();
    $('retireExport').disabled=true;
    const first=Number(last.min),end=number('lastIssuedAt'),ttl=number('retireLifetime');
    $('retireRange').textContent=end===null || ttl===null || !last.validity.valid
      ? 'Enter the issuer timing bounds.'
      : `Issuance ${first}–${end}s · Switch ${end+1}s · Last expiry ${end+ttl}s`;
  }
  form.oninput=reset;
  $('direction').onchange=()=>{
    const first=$('direction').value==='forward'?0:60;
    const delta=first-Number(last.min);
    last.min=first;
    last.max=first+119;
    if(number('lastIssuedAt')!==null) last.value=number('lastIssuedAt')+delta;
    reset();
  };
  $('retire').onclick=()=>dialog.showModal();
  $('retireClose').onclick=()=>dialog.close();
  $('retireExport').onclick=()=>{if(evidence)download('retirement.json',evidence);};
  reset();

  function render({original:r,advice:{candidate:c,reason,diff},brief}) {
    const summary=!r.sessions?'No session replay':r.rules.mode==='revoke'
      ? `Unexpected grants during revocation checks · ${r.grants}`
      : `${r.lost} of ${r.sessions} sessions lost at ${r.change.retireAt}s`;
    const failure=r.rows.find(x=>x.expected!==x.actual);
    const labels={
      atSwitch:'Outgoing at switch',finalValid:'Last valid second',
      expiryControl:'Expiry under overlap',atExpiry:'Expiry under plan',incoming:'New signer',wrongAudience:'Wrong audience',
      wrongIssuer:'Wrong issuer',changedSignature:'Altered signature'
    };
    function cell(row){
      const match=row.expected===row.actual;
      return `<td class="${match?'good':'bad'}">HTTP ${row.status} · ${match?'Pass':'Mismatch'}${row.claim?' · '+row.claim:''}</td>`;
    }
    const rows=r.rows.filter(x=>labels[x.name]).map(x=>{
      const other=c?.rows.find(y=>y.name===x.name);
      const time=['incoming','wrongAudience','wrongIssuer','changedSignature'].includes(x.name)?'cutoff':x.at+'s';
      return `<tr><td>${labels[x.name]} · ${time}</td>${cell(x)}${other?cell(other):''}</tr>`;
    }).join('');
    result.innerHTML=`<div class="row"><h3>${summary}</h3>${badge(r)}</div>
      ${r.missing.length?`<p>Missing evidence · ${r.missing.join(', ')}</p>`:''}
      ${failure?`<p>${r.failures} of ${r.rows.length} checks failed. First mismatch · ${failure.name} at ${failure.at}s${failure.issuedAt!=null?` · issued at ${failure.issuedAt}s`:''} · ${failure.actual}</p>`:''}
      ${rows?`<table><thead><tr><th>Probe</th><th>Submitted · ${r.change.retireAt}s</th>${c?`<th>Retest · ${c.change.retireAt}s</th>`:''}</tr></thead><tbody>${rows}</tbody></table>`:''}
      <p>${reason}</p>
      ${c?`<pre class="scheduleDiff">${diff}</pre><div class="row"><strong>${c.rows.length-c.failures} of ${c.rows.length} passed ${badge(c)}</strong>
        <button id="useRetest" class="link">Load ${c.change.retireAt}s</button></div>`:''}
      <div class="reviewActions"><button id="retireBrief" class="link">Review brief · MD</button>
      ${c?'<button id="retirePlan" class="link">Retested plan · JSON</button>':''}</div>
      <div class="row packageRow"><button id="retirePackage">Offline regression ZIP</button>
        <span id="retirePackageStatus" role="status">Includes the runner for Node ${r.node}.</span></div>`;
    $('retirePackage').onclick=()=>downloadPackage(evidence,$('retirePackage'),$('retirePackageStatus'));
    $('retireBrief').onclick=()=>download('retirement-brief.md',brief);
    if(c) $('retirePlan').onclick=()=>download('retirement-retested.json',c.change);
    if(c) $('useRetest').onclick=()=>{
      $('retireAt').value=c.change.retireAt;
      reset();
      $('retireAt').focus();
    };
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if($('retireRun').disabled)return;
    const contract={version:1,target:'ML-DSA-44',direction:$('direction').value,mode:$('mode').value,
      lastIssuedAt:number('lastIssuedAt'),lifetimeSeconds:number('retireLifetime'),deadline:number('deadline')};
    const plan={version:1,retireAt:number('retireAt')};
    reset();
    $('retireFields').disabled=$('retireRun').disabled=$('run').disabled=$('apply').disabled=true;
    result.textContent='Verifying outgoing and incoming sessions…';
    try {
      const response=await fetch('/api/retirement',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contract,plan})
      });
      const data=await response.json();
      if(!response.ok) throw Error(data.error);
      render(data);
      evidence=data;
      $('retireExport').disabled=false;
    } catch(error) {
      result.textContent=error instanceof TypeError?'Could not reach the local verifier.':error.message;
    } finally {
      $('retireFields').disabled=$('retireRun').disabled=$('run').disabled=$('apply').disabled=false;
      if(dialog.open) result.scrollIntoView({block:'nearest'});
    }
  };
}
