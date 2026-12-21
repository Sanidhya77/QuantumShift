// This file is copied to the root of an exported package.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const here=name=>new URL(name,import.meta.url);

async function load(){
  const manifest=JSON.parse(await readFile(here('manifest.json'),'utf8'));
  if(manifest.version!==1 || manifest.node!==process.version)
    throw Error('This package requires Node '+manifest.node+' exactly. Running '+process.version+'.');
  for(const [name,expected] of Object.entries(manifest.files)){
    const bytes=await readFile(here(name)).catch(()=>{throw Error('Missing package file: '+name);});
    if(createHash('sha256').update(bytes).digest('hex')!==expected)
      throw Error('Changed package file: '+name+'. Extract a fresh copy and use a separate plan file.');
  }
  const {readData}=await import('./src/contract.mjs');
  const rules=await readData(here('contract.json'));
  async function check(file){
    const plan=await readData(file);
    if(manifest.scenario==='rollback'){
      const {verify}=await import('./src/review.mjs');
      return verify(rules,plan);
    }
    const {retirement}=await import('./src/retirement.mjs');
    return (await retirement(rules,plan)).original;
  }
  return {manifest,check};
}

export function describe(r){
  const failure=r.rows.find(row=>row.expected!==row.actual);
  return [
    r.verdict+' · '+r.id+' · '+r.failures+' mismatches in '+r.rows.length+' checks',
    r.policy ? r.policy.passed + '/' + r.policy.required + ' policy controls passed' : 'Policy controls unmeasured',
    failure && 'First mismatch · '+failure.name+' at '+failure.at+'s · expected '+failure.expected+' · observed '+failure.actual,
    failure?.firstRead!=null && 'First fetch '+failure.firstRead+'s · delay '+failure.delivery+'s',
    failure?.issuedAt!=null && 'Issued at '+failure.issuedAt+'s',
    r.missing.length && 'Missing evidence · '+r.missing.join(', ')
  ].filter(Boolean).join('\n');
}

export async function selected(plan){
  const {check,manifest}=await load();
  const result=await check(plan??here('submitted.json'));
  if(plan==null && result.id!==manifest.reviews[0].id) throw Error('Submitted review ID changed.');
  return result;
}

async function main(args){
  if(args.length>1) throw Error('Use node replay.mjs [--compare | plan.json]');
  if(args[0]==='--compare'){
    const {manifest,check}=await load();
    for(const review of manifest.reviews){
      const result=await check(here(review.file));
      console.log(review.file+' · '+describe(result));
      if(result.id!==review.id || result.verdict!==review.verdict)
        throw Error('Review differs from exported evidence.');
    }
    console.log('Recorded outcomes reproduced. Each plan keeps its own verdict.');
    return;
  }
  const result=await selected(args[0]);
  console.log(describe(result));
  process.exitCode={READY:0,BLOCKED:2,INCOMPLETE:3}[result.verdict];
}

if(import.meta.main) main(process.argv.slice(2)).catch(err=>{
  console.error(err.name==='ZodError' || err instanceof SyntaxError ? 'Invalid plan or package JSON.' : err.message);
  process.exitCode=1;
});
