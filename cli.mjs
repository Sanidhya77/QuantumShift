#!/usr/bin/env node
import { mkdir, writeFile, mkdtemp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('./out/',import.meta.url));
const help = `QuantumShift. Add quantum-safe login keys without locking people out.

  open         Open the site on this computer, with every check below that needs an app
  scan         Find login libraries in a project folder that break when the new key is added
  check-app    Test a copy of your own app with real test logins
  check-key    Attack-test a public key: can a login it signs be forged, and is it quantum-safe?

Add --help to scan or check-app for the options. README.md has the older commands: verify, suggest, demo, retirement, inspect, audit, stage.`;

async function main([command='help',target='ML-DSA-44',flag,id,...rest]) {
  if (['help','--help','-h'].includes(command)) return console.log(help);
  if (command==='open') {
    const { main: site } = await import('./src/site.mjs');
    return site(process.argv.slice(3));
  }
  if (command==='scan') {
    const { command: scan } = await import('./src/scan/command.mjs');
    return scan(process.argv.slice(3));
  }
  if(command==='retirement' || (command==='demo' && target==='retirement')){
    const { retirementCommand } = await import('./src/retirement-command.mjs');
    return retirementCommand(command==='demo',process.argv.slice(command==='demo'?4:3));
  }
  if (command==='check-app') {
    const { command: check } = await import('./src/check/command.mjs');
    return check(process.argv.slice(3));
  }
  if (command==='check-key') {
    const { command: checkKey } = await import('./src/key/command.mjs');
    return checkKey(process.argv.slice(3));
  }
  if (['demo','verify','suggest'].includes(command)) {
    const { command: run } = await import('./src/commands.mjs');
    return run(process.argv.slice(2));
  }
  // A local scan must work before npm ci, even on a machine without network access.
  const { audit, basePath, inspect, targets } = await import('./engine.mjs');
  const { report } = await import('./report.mjs');
  if (!targets.includes(target) || !['inspect','audit','stage'].includes(command) ||
      rest.length || (command==='stage' ? flag!=='--approve'||!id : ![undefined,'--json'].includes(flag)||id)) {
    throw Error('Usage: node cli.mjs inspect|audit TARGET [--json] or node cli.mjs stage TARGET --approve REVIEW_ID');
  }
  if(command==='inspect') {
    console.log(JSON.stringify(inspect(await readFile(basePath,'utf8'),target),null,2));
    return;
  }
  const r = await audit(target);
  if (command==='stage') {
    if(!r.ready) throw Error('Blocked. Resolve failed baseline or candidate checks first.');
    if(id!==r.digest) throw Error('Review ID mismatch. Rerun the audit and review the new diff.');
    await mkdir(out,{recursive:true});
    const path = await mkdtemp(join(out,'reviewed-'+r.digest+'-'));
    for (const [step,body] of Object.entries(r.source))
      await writeFile(join(path,step+'.mjs'),body,{flag:'wx'});
    await writeFile(join(path,'review.md'),report(r),{flag:'wx'});
    console.log('Saved tested policies to '+path+'\nOriginal policy unchanged.');
    return;
  }
  if(flag==='--json') console.log(JSON.stringify(r,null,2));
  else {
    await mkdir(out,{recursive:true});
    const dir = await mkdtemp(join(out,target+'-'));
    await writeFile(join(dir,'audit.md'),report(r),{flag:'wx'});
    await writeFile(join(dir,'audit.json'),JSON.stringify(r,null,2),{flag:'wx'});
    await writeFile(join(dir,'preview.diff'),r.patch,{flag:'wx'});
    console.log('\nQuantumShift   RS256 -> '+target+'   '+(r.ready?'REVIEW':'BLOCKED'));
    console.log('Token bytes    '+r.bytes.rsa+' -> '+r.bytes.target+'    Header limit '+r.current.maxHeaderBytes+' B\n');
    for (const c of r.checks)
      console.log((c.pass?' OK  ':'FAIL ')+c.phase.padEnd(15)+c.name+'   '+c.actual);
    console.log('\nReport: '+join(dir,'audit.md')+'\nReview ID: '+r.digest);
  }
  if(!r.ready) process.exitCode=2;
}
main(process.argv.slice(2)).catch(e=>{
  const error = e.code==='ERR_MODULE_NOT_FOUND' && e.message.startsWith('Cannot find package ') ?
    'Missing QuantumShift dependencies. Run npm ci --ignore-scripts in the QuantumShift folder, then retry this command.' :
    e.name==='ZodError' ? 'Unsupported contract or plan fields. See examples/.' :
    e instanceof SyntaxError ? 'Invalid JSON input.' : e.message;
  console.error(error);
  process.exitCode=1;
});
