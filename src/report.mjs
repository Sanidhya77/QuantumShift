const css = `*{box-sizing:border-box}
:root{--ink:#102940;--gray:#516476;--line:#d7e0e6;--ok:#086555;--err:#a43621;--paper:#f4f7f8}
body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.52 system-ui,sans-serif}
main,header>div{width:min(1100px,92%);margin:auto}
header{background:var(--ink);color:white}
header>div,.row,nav{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
header>div{padding:18px 0}header strong{font-size:20px;letter-spacing:-.5px}
header span{color:#9ce4d5}nav a{color:#d6e9ef;font-size:14px}
a{color:var(--ok);text-underline-offset:3px}small,.tag{font:600 12px/1.5 ui-monospace,monospace;letter-spacing:.06em}
main{padding:34px 0 52px}
h1,h2,h3,p{margin:0}h1{font-size:clamp(30px,4vw,44px);letter-spacing:-.04em;line-height:1.16;margin:6px 0 12px}
h2{font-size:21px;letter-spacing:-.02em}h3{font-size:16px}p{color:var(--gray)}.lead{max-width:80ch}
.cards,.pair{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(360px,100%),1fr))}
.cards{margin:26px 0 18px}
section,article{border:1px solid var(--line);border-radius:14px;padding:22px;background:white;min-width:0}
article{border-top:4px solid #a9710a}article.BLOCKED{border-top-color:#d85436}article.READY{border-top-color:#16856b}
.tag{display:inline-block;border-radius:5px;padding:4px 9px;background:#fdf0d4;color:#7b5000}
.BLOCKED .tag{color:var(--err);background:#ffede8}.READY .tag{color:var(--ok);background:#e1f5ed}
.stat{font-weight:700;font-size:32px;letter-spacing:-.04em}
article p{font-size:14px;margin-top:8px}section{margin-bottom:16px}
small{color:var(--gray)}code,pre{font:13px/1.6 ui-monospace,monospace;overflow-wrap:anywhere}
pre{background:#eef4f5;padding:12px 14px;border-radius:8px;white-space:pre-wrap}
.legend{display:flex;gap:15px;flex-wrap:wrap;color:var(--gray);font-size:13px}
.pass{background:#ccece3}.fail{background:#d85436}
i{display:inline-block;width:11px;height:11px;border-radius:2px;margin-right:5px}
.band{display:grid;grid-template-columns:120px 1fr;gap:12px;margin:18px 0;align-items:center}
.strip{display:flex;gap:2px}
button{cursor:pointer;color:var(--ink);border:0}
.strip>*{border-radius:3px;flex:1;min-width:0;padding:0;height:32px}
.strip .fail{background:repeating-linear-gradient(135deg,#ba3c23 0 5px,#d54b30 5px 8px)}
.strip .unused{background:#edf0f2}
.strip button:hover,.strip [aria-pressed=true],button:focus-visible{outline:2px solid var(--ink);outline-offset:1px}
.axis{display:flex;justify-content:space-between;font-size:12px;color:var(--gray);margin-top:4px}
.trace{background:#eef4f5;padding:16px;border-radius:10px;margin-top:12px}
.trace p{font-size:14px;margin-top:6px}
.scroll{overflow:auto}
table{border-collapse:collapse;width:100%;font-size:14px;text-align:left}
td,th{border-bottom:1px solid var(--line);padding:10px 8px;white-space:nowrap}
th{color:var(--gray);font-weight:600}
details{margin-top:14px}summary{cursor:pointer;font-weight:600}
footer{padding-top:8px;color:var(--gray);font-size:13px}
@media(max-width:680px){section,article{padding:15px}.band{grid-template-columns:1fr;gap:4px}.strip{gap:1px}.strip>*{height:42px}header>div{gap:6px}main{padding-top:20px}}
@media print{*{print-color-adjust:exact}section,article{break-inside:avoid}nav{display:none}}`;
function card(r,title) {
  const label=r.verdict==='READY'?'READY FOR REVIEW':r.verdict;
  return `<article class="${r.verdict}"><div class="row"><small>${title} · ${r.change.rollbackAt} S</small><span class="tag">${label}</span></div>
    <div><span class="stat">${r.failures}</span> mismatches in ${r.rows.length} checks</div>
    <p>${r.histories} histories · ${r.denials} unexpected denials · ${r.grants} unexpected grants</p>
    <p>${r.policy ? r.policy.passed + '/' + r.policy.required + ' policy controls passed' : 'Policy controls unmeasured'}</p>
    <p>Review <code>${r.id}</code></p></article>`;
}

function explain(r) {
  if (r.layer==='policy') return 'The proposal is later than the approved deadline.';
  if (r.status===431) return 'HTTP refused the request before authentication.';
  if (r.actual==='ERR_JWKS_NO_MATCHING_KEY' && !r.lookups)
    return 'The verifier still held A and B. Its refresh cooldown prevented another lookup for C.';
  if (r.actual==='accepted') return 'The signed login reached the handler with the expected identity.';
  return 'The verifier returned '+r.actual+'.';
}

function event(r,next) {
  const read=r.firstRead===null?'Fresh verifier':'First fetch at '+r.firstRead+' s';
  return `<b>${read} · HTTP ${r.status}</b>
    <p>Installed at ${r.installedAt??'—'} s · Keys ${r.ids||'—'} · ${r.lookups} lookups on this request</p>
    <p>${explain(r)}</p>${next?`<p><b>Retest at ${next.at} s</b> · HTTP ${next.status} · ${next.actual}</p>`:''}`;
}

function timeline(r,c) {
  const history=x=>x.name==='restored' && x.firstRead!==null;
  const list=r.rows.filter(history), after=c?.rows.filter(history)??[];
  if (!list.length) return '';
  const focus=Math.max(0,list.findIndex(x=>x.actual!==x.expected));
  const bands=r.rules.deliverySeconds.map(delay=>{
    const buttons=list.map((x,i)=>{
      if(x.delivery!==delay) return '';
      const text=`First fetch ${x.firstRead} s, delay ${delay} s, HTTP ${x.status}`;
      return `<button class="${x.actual===x.expected?'pass':'fail'}" title="${text}" aria-label="${text}"
        aria-pressed="${i===focus}" data-index="${i}"></button>`;
    }).join('');
    return `<div class="band"><h3>${delay?delay+' s delay':'No delay'}</h3><div>
      <div class="strip">${buttons}${'<span class="unused"></span>'.repeat(delay)}</div>
      <div class="axis"><span>0 s</span><span>First key fetch</span><span>${r.rules.lastWarmSecond} s</span></div></div></div>`;
  }).join('');
  return `<section><div class="row"><h2>Which logins changed?</h2>
    <div class="legend"><span><i class="pass"></i>As expected</span><span><i class="fail"></i>Mismatch</span></div></div>
    <p>Choose a first fetch time to inspect the submitted plan. Blank marks fall outside coverage.</p>${bands}
    <div class="pair"><div class="trace">${event(r.rows[0])}</div>
    <div class="trace" id="detail" aria-live="polite">${event(list[focus],after[focus])}</div></div>
    ${list.map((x,i)=>`<template id="event-${i}">${event(x,after[i])}</template>`).join('')}</section>`;
}

export function render({original:r,advice}) {
  const c=advice?.candidate;
  const errors=r.rows.filter(x=>x.actual!==x.expected);
  const title=errors.length?'Review the failed checks':r.verdict==='READY'?'All required checks passed':'More evidence is needed';
  const lead=errors.length?explain(errors[0]):r.missing.length?r.missing.join(' · '):'This schedule passed the required synthetic login and expiry checks.';
  const rows=errors.map(x=>`<tr><td>${x.name}</td><td>${x.firstRead??'—'}</td><td>${x.delivery??'—'}</td>
    <td>${x.at}</td><td>${x.expected}</td><td>${x.actual}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
    <title>QuantumShift · Rollback review</title><style>${css}</style>
    <header><div><strong>Quantum<span>Shift</span></strong><nav><a href="review.md">Summary</a>
    <a href="evidence.json">Evidence JSON</a><a href="regression.test.mjs" download>Download test</a></nav></div></header>
    <main><small>CAMPUS LOGIN &nbsp; / &nbsp; ML-DSA-44 → RS256</small><h1>${title}</h1><p class="lead">${lead}</p>
    <div class="cards">${card(r,'SUBMITTED')}${c?card(c,'RETESTED'):''}</div>
    ${timeline(r,c)}
    ${advice?`<section><h2>${c?'Proposed schedule':'Review notes'}</h2><p>${advice.reason}</p>
    <p><a href="review-brief.md">Review brief</a>${c?' · <a href="retested.json" download>Retested plan</a>':''}</p>
    ${advice.diff?`<pre>${advice.diff}</pre><p>Only the timing changed. The owner’s requirements are unchanged. Nothing was applied.</p>`:''}</section>`:''}
    <section><h2>Coverage and assumptions</h2><p>Key A signed earlier RSA sessions. B signed ML-DSA sessions. The backup RSA key C was published at 0 s.
    The last allowed rollback is ${r.rules.lastAllowedRollback??'unknown'} s.</p>
    <p>Intermediary ${r.rules.intermediarySeconds??'unknown'} s · Resolver ${r.rules.resolverSeconds??'unknown'} s · Cooldown ${r.rules.cooldownSeconds??'unknown'} s · HTTP limit ${r.rules.headerBytes} bytes</p>
    ${r.missing.length?`<p>Missing evidence · ${r.missing.join(', ')}</p>`:''}
    ${rows?`<details><summary>Submitted plan · ${errors.length} mismatches</summary><div class="scroll"><table>
    <thead><tr><th>Check</th><th>First fetch</th><th>Delay</th><th>Time</th><th>Expected</th><th>Observed</th></tr></thead>
    <tbody>${rows}</tbody></table></div></details>`:''}
    </section><footer>Node ${r.node} · Controlled clock · Synthetic sessions · Loopback HTTP and real signatures · Simulated key delivery · No deployment</footer></main>
    <script>for (const b of document.querySelectorAll('button[data-index]')) {
      b.onclick = () => {
        document.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed','false');
        b.setAttribute('aria-pressed','true');
        document.getElementById('detail').replaceChildren(document.getElementById('event-'+b.dataset.index).content.cloneNode(true));
      }
    }</script></html>`;
}
