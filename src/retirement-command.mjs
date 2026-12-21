import { parseArgs } from 'node:util';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readData } from './contract.mjs';
import { retirement } from './retirement.mjs';
import { migrationBrief } from './brief.mjs';
import { portable } from './portable/package.mjs';

function describe(label,r){
  const failure=r.rows.find(x=>x.expected!==x.actual);
  const lost=r.rows.find(x=>x.name==='cutoff' && x.expected==='accepted' && x.actual!==x.expected);
  return [
    '## '+label+' · '+r.verdict+' · '+r.id,
    'Retire at '+r.change.retireAt+' s · '+r.rows.length+' checks · '+r.failures+' mismatches',
    r.policy ? r.policy.passed + '/' + r.policy.required + ' policy controls passed' : 'Policy controls unmeasured',
    r.sessions && r.rules.mode==='planned' && r.lost+' lost sessions out of '+r.sessions+' at cutoff · '+r.expired+' already expired under overlap',
    r.rules.mode==='revoke' && 'Unexpected grants during revocation checks · '+r.grants,
    failure && 'First mismatch · '+failure.name+' at '+failure.at+' s · expected '+failure.expected+', observed '+failure.actual,
    lost && 'First lost session issued at '+lost.issuedAt+' s · HTTP '+lost.status,
    ...r.rows.filter(x=>['finalValid','expiryControl','atExpiry'].includes(x.name))
      .map(x=>x.name+' at '+x.at+' s · HTTP '+x.status+' · '+x.actual),
    r.missing.length && 'Missing evidence · '+r.missing.join(', ')
  ].filter(Boolean).join('\n\n');
}

function regression(rules){
  return `import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

test('outgoing sessions follow the retirement contract', async ()=>{
  assert(process.env.QS_PLAN,'Set QS_PLAN to a retirement plan file');
  const {retirement}=await import(pathToFileURL(resolve('src/retirement.mjs')).href);
  const plan=JSON.parse(await readFile(process.env.QS_PLAN,'utf8'));
  const {original:r}=await retirement(${JSON.stringify(rules,null,2)},plan);
  assert.equal(r.verdict,'READY',JSON.stringify(r.rows.find(x=>x.expected!==x.actual) ?? r.missing));
});
`;
}

export async function retirementCommand(demo,args){
  const {values}=parseArgs({args,options:{
    contract:{type:'string'},plan:{type:'string'},json:{type:'boolean'}
  }});
  if(demo ? values.contract!==undefined || values.plan!==undefined : !values.contract || !values.plan)
    throw Error('Use demo retirement [--json] or retirement --contract FILE --plan FILE [--json]');
  const rules=await readData(demo?new URL('../examples/retirement.json',import.meta.url):values.contract);
  const plan=await readData(demo?new URL('../examples/early.json',import.meta.url):values.plan);
  const result=await retirement(rules,plan);
  const {original:r,advice:{candidate:c,reason}}=result;
  result.brief=migrationBrief(r,result.advice);
  if(values.json) console.log(JSON.stringify(result));
  else {
    const summary=[
      '# QuantumShift · Key retirement · '+rules.direction+' · '+rules.mode,
      rules.lastIssuedAt!=null && rules.lifetimeSeconds!=null &&
        'Last issuance '+rules.lastIssuedAt+' s + lifetime '+rules.lifetimeSeconds+' s = expiry '+(rules.lastIssuedAt+rules.lifetimeSeconds)+' s.',
      describe('Submitted plan',r),reason,result.advice.diff,c && describe('Retested proposal',c),
      'Synthetic logins, controlled clock, zero leeway and immediate policy changes. No deployment.'
    ].filter(Boolean).join('\n\n');
    await mkdir('out',{recursive:true});
    const dir=await mkdtemp(join('out','retirement-'));
    const files={'review.md':summary+'\n','evidence.json':JSON.stringify(result,null,2),
      'retirement.test.mjs':regression(r.rules),'regression.zip':await portable(result)};
    files['review-brief.md']=result.brief;
    if(c) files['retested.json']=JSON.stringify(c.change,null,2)+'\n';
    for(const [name,body] of Object.entries(files)) await writeFile(join(dir,name),body,{flag:'wx'});
    console.log(summary+'\n\nReport · '+join(dir,'review.md')+'\nOffline package · '+join(dir,'regression.zip'));
  }
  process.exitCode=demo ? (r.verdict==='BLOCKED' && r.lost===59 && c?.verdict==='READY'?0:1)
    : {BLOCKED:2,READY:0,INCOMPLETE:3}[r.verdict];
}
