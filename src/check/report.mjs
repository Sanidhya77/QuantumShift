// One saved page with no scripts and no outside files. It never holds a login or a private key.
import { ruleLink, ruleName } from './unknown.mjs';
import { explain, explainAttacks, explainUnknown } from './advice.mjs';
import { inWords, loginName } from './decide.mjs';

const escape = value => String(value).replace(/[&<>"']/g,char=>'&#'+char.charCodeAt(0)+';');
const verdicts = {READY:'Ready',NOT_READY:'Not ready',NOT_PROVEN:'Not proven'};
const results = {pass:'Passed',fail:'Failed',unproven:'Not proven'};
const expected = {accepted:'Accepted',refused:'Refused',same:'Same answer as the second login'};

function attackTable(forged) {
  const rows = explainAttacks(forged).map(({name,rule,link,result,text,through,fix})=>`<tr><th scope="row">${escape(name)}</th><td><a href="${escape(link)}">${escape(rule)}</a></td><td class="${result}">${results[result]}</td></tr>
<tr class="why"><td colspan="3">${escape(text)}${through.length ? ' Worked with: '+escape(through.join('; '))+'.' : ''}${fix ? ' <b>Fix:</b> '+escape(fix) : ''}</td></tr>`).join('\n');
  return `<h2>Forged logins</h2>
<p>A safe app refuses every one of these.</p>
${rows ? `<div class="table"><table>
<thead><tr><th>Attack</th><th>Rule</th><th>Result</th></tr></thead>
<tbody>
${rows}
</tbody></table></div>` : '<p>They were not sent, because the app did not accept a good login first.</p>'}
`;
}
function unknownTable(result) {
  const rows = explainUnknown(result).map(({name,result,text})=>`<tr><th scope="row">${escape(name)}</th><td class="${result}">${results[result]}</td></tr>
<tr class="why"><td colspan="2">${escape(text)}</td></tr>`).join('\n');
  return `<h2>Made-up keys</h2>
<p>An app should skip a key that it does not know and keep working (<a href="${ruleLink}">${ruleName}</a>).</p>
${rows ? `<div class="table"><table>
<thead><tr><th>Key added to the list</th><th>Result</th></tr></thead>
<tbody>
${rows}
</tbody></table></div>` : '<p>They were not added, because the app did not accept a good login first.</p>'}
`;
}
export function reportPage(result) {
  const text = explain(result);
  const rows = result.checks.map((check,i)=>`<tr><th scope="row">${escape(loginName(check.id,result.alg))}</th><td>${escape(check.alg ?? 'Not sent')}</td><td>${check.keys?.length ?? ''}</td><td>${expected[check.expected]}</td><td>${check.mixed ? 'Mixed' : check.status ?? (check.reason ? 'Not sent' : 'No answer')}</td><td class="${check.result}">${results[check.result]}</td></tr>
<tr class="why"><td colspan="6">${escape(text.checks[i].title)}. ${escape(text.checks[i].text)}</td></tr>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(result.name)}: ${verdicts[result.verdict]}</title>
<style>
body{font:17px/1.55 system-ui,sans-serif;color:#14181f;background:#fff;max-width:900px;margin:0 auto;padding:40px 24px}
h1{font-size:32px;line-height:1.15;margin:8px 0}h2{font-size:21px;margin:36px 0 8px}p{max-width:62ch}
.table{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:10px 12px 4px 0;vertical-align:top}thead th{border-bottom:2px solid #14181f;padding-bottom:8px}
.why td{padding:0 12px 12px 0;border-bottom:1px solid #cfd5de;color:#4a5464;font-size:15px}
.verdict{display:inline-block;padding:4px 10px;border:2px solid;border-radius:3px;font-weight:600}
.pass,.READY{color:#0d6b45}.fail,.NOT_READY{color:#ad2417}.unproven,.NOT_PROVEN{color:#7d5200}.pass,.fail,.unproven{font-weight:600}
small{color:#4a5464}
</style>
</head>
<body>
<span class="verdict ${result.verdict}">${verdicts[result.verdict]}</span>
<h1>${escape(text.headline)}</h1>
<p>${escape(text.summary)}</p>
<p><small>${escape(result.name)} · ${escape(result.path)} · ${escape(result.at.replace('T',' ').slice(0,16))} UTC · ${result.mode==='both' ? inWords('Should accept RSA and quantum-safe logins',result.alg) : 'Should not accept quantum-safe logins yet'}</small></p>
${text.cause ? `<h2>Fix this first</h2>
<p><b>Likely cause:</b> ${escape(text.cause)}</p>
<ol>${text.steps.map(([title,more])=>`<li><b>${escape(title)}.</b> ${escape(more)}</li>`).join('')}</ol>` : ''}
<p><b>${escape(text.warning)}</b></p>
<h2>Six test logins</h2>
<div class="table"><table>
<thead><tr><th>Login</th><th>Signed with</th><th>Keys in the list</th><th>Expected</th><th>App answered</th><th>Result</th></tr></thead>
<tbody>
${rows}
</tbody></table></div>
${result.attacks ? attackTable(result.attacks) : ''}${result.unknown ? unknownTable(result) : ''}<h2>What this covers</h2>
<p>QuantumShift sent these test logins to one test copy on one computer${result.carry?.cookie ? ', in a cookie' : ''}.${result.processes>1 ? ` It sent each one several times to reach the ${Number(result.processes)} processes, but it cannot prove that it reached every one.` : ''}${text.cause ? ' The cause is a likely one, because the app’s answers cannot show what happened inside it.' : ''} This report does not cover other apps, other copies or your live system.</p>
</body>
</html>
`;
}
