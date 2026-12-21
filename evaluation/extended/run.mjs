import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { references } from './reference.mjs';
import { compare, print } from './summary.mjs';

const start=performance.now();
const {values}=parseArgs({options:{recorded:{type:'boolean'},json:{type:'boolean'}}});
const {groups,trace}=references();

async function recorded() {
  const {validateRecorded}=await import('./recorded.mjs');
  const saved=validateRecorded(groups);
  console.error('Recorded comparison verified · no new requests');
  return saved;
}

async function run() {
  const {methods}=await import('./measure.mjs');
  const report={freeze:'21a130a',node:process.version,groups:{}};
  console.error('Setup ms',Math.round(performance.now()-start));
  for(const [name,inputs] of Object.entries(groups)) {
    const before=performance.now();
    const rows=await methods[name](inputs,trace);
    const result=compare(name,inputs,rows);
    report.groups[name]=result;
    console.error(name,'ms',Math.round(performance.now()-before));
    if(result.disagreements.length) {
      process.exitCode=1;
      console.error(name,result.disagreements);
    }
  }
  return report;
}

const report=values.recorded ? await recorded() : await run();
if(values.json) console.log(JSON.stringify(report,null,2));
else print(report);
