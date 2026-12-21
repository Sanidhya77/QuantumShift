import { readFile } from 'node:fs/promises';
import { runtimeFiles, sha256 } from './vendor.mjs';
import { zip } from './zip.mjs';

const json=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');
const source=async name=>{
  const text=await readFile(new URL(name,import.meta.url),'utf8');
  return Buffer.from(text.replaceAll('\r\n','\n'));
};

function guide({scenario,node,reviews,dependencies}){
  return [
    '# QuantumShift · '+scenario+' regression',
    'Extract the entire ZIP into a new directory. Open a terminal there with Node '+node+
      '. No npm install, network service or QuantumShift checkout is required. Allow disposable loopback listeners.',
    '## Reproduce the review',
    'Run `node replay.mjs --compare`. It succeeds if the recorded verdicts and review IDs match fresh runs. A reproduced block still blocks that plan.',
    ...reviews.map(r=>'- `node replay.mjs '+r.file+'` → '+r.verdict+' · '+r.id),
    '## Check a new plan',
    'Copy submitted.json to my-plan.json. Change only '+(scenario==='rollback'?'rollbackAt':'retireAt')+
      '. Run `node replay.mjs my-plan.json`. Exit 0 means READY, 2 BLOCKED, 3 INCOMPLETE and 1 an input or execution error.',
    '## Use as a regression test',
    'Run `node --test regression.test.mjs`. It tests submitted.json by default and fails unless READY. To use another plan, set QS_PLAN to its path relative to your working directory or use an absolute path.',
    'PowerShell · `$env:QS_PLAN="my-plan.json"` then `node --test regression.test.mjs`',
    'POSIX · `QS_PLAN=my-plan.json node --test regression.test.mjs`',
    '## Scope and provenance',
    'Synthetic local HTTP and signatures, controlled time, reference adapter only. No staging or deployment. The manifest checks for accidental changes. It does not authenticate the sender. Run code only from a trusted source.',
    'The full original package-lock.json is a review ID input. Do not run npm install here. Included runtime code and license notices follow.',
    ...Object.entries(dependencies).map(([pkg,v])=>'- '+pkg+' '+v+' · MIT · node_modules/'+pkg+'/LICENSE'+(pkg==='jose'?'.md':'')),
    ''
  ].join('\n\n');
}

// Accept engine results only. Package normalized inputs and review references,
// never the full report, process environment, arbitrary project files or user paths.
export async function portable({original:r,advice}){
  const scenario=r.scenario==='retirement'?'retirement':'rollback';
  const candidate=advice?.candidate;
  if(candidate && JSON.stringify(candidate.rules)!==JSON.stringify(r.rules))
    throw Error('Retested owner requirements differ');
  const lockBytes=await source('../../package-lock.json');
  const lock=JSON.parse(lockBytes);
  const files=await runtimeFiles(lock);
  files.set('package-lock.json',lockBytes);
  const modules=scenario==='retirement'?['retirement','retirement-replay','proposal']:['review','worker'];
  for(const name of ['contract','policy',...modules])
    files.set('src/'+name+'.mjs',await source('../'+name+'.mjs'));
  files.set('replay.mjs',await source('replay.mjs'));
  files.set('regression.test.mjs',await source('regression.mjs'));
  files.set('contract.json',json(r.rules));
  const reviews=[];
  for(const [file,review] of [['submitted.json',r],['retested.json',candidate]]){
    if(!review)continue;
    files.set(file,json(review.change));
    reviews.push({file,id:review.id,verdict:review.verdict});
  }
  const dependencies=Object.fromEntries(['jose','zod'].map(name=>[name,lock.packages['node_modules/'+name].version]));
  const meta={version:1,scenario,node:r.node,dependencies,reviews};
  files.set('README.md',Buffer.from(guide(meta)));
  const hashes=Object.fromEntries([...files].map(([name,data])=>[name,sha256(data)]));
  files.set('manifest.json',json({...meta,files:hashes}));
  return zip(files);
}
