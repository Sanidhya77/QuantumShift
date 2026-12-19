import { parseArgs } from 'node:util';
import { readData } from '../../src/contract.mjs';
import { verify } from '../../src/review.mjs';
import { observe } from './observe.mjs';
import { assess } from './assess.mjs';

export async function compare(elapsed){
  const assessment=assess(elapsed);
  const owner=await readData(new URL('../../examples/campus.json',import.meta.url));
  const controlled=[];
  for(const rollbackAt of [90,93]){
    const review=await verify(owner,{version:1,rollbackAt});
    const probes=rollbackAt===90
      ? [['fresh-C',null,0],['immediate-C',58,0],['delayed-C',58,3]]
      : [['independent-C',58,3]];
    const comparisons=probes.map(([name,firstRead,delivery])=>{
      const row=review.rows.find(r=>r.name==='restored' && r.firstRead===firstRead && r.delivery===delivery);
      const observed=elapsed.rows?.find(r=>r.name===name);
      const match=!!row && !!observed && row.actual===observed.outcome &&
        row.ids===observed.ids && row.lookups===observed.lookups;
      return {name,firstRead,delivery,match,actual:row?.actual,ids:row?.ids,lookups:row?.lookups,http:row?.status};
    });
    controlled.push({clock:review.clock,rollbackAt,id:review.id,verdict:review.verdict,
      checks:review.rows.length,failures:review.failures,comparisons});
    if(review.missing.length || comparisons.some(x=>x.actual===undefined))
      assessment.issues.push('Incomplete controlled replay at '+rollbackAt+'s');
    if(review.failures!==(rollbackAt===90?1:0) || comparisons.some(x=>!x.match))
      assessment.differences.push('Controlled replay at '+rollbackAt+'s');
  }
  if(assessment.issues.length) assessment.status='INCONCLUSIVE';
  else if(assessment.differences.length) assessment.status='DIFFERENT';
  return {assessment,elapsed,controlled};
}

if(import.meta.main){
  const {values}=parseArgs({options:{recorded:{type:'boolean'},json:{type:'boolean'}}});
  if(!values.recorded) console.error('Starting the local 94-second delivery trial. Keep this machine awake.');
  const elapsed=values.recorded
    ?await readData(new URL('./observed-in-flight.json',import.meta.url))
    :await observe();
  const result=await compare(elapsed);
  const {assessment,controlled}=result;
  const source=values.recorded?'recorded':'live';
  if(values.json) console.log(JSON.stringify({source,...result},null,2));
  else {
    console.log('Q6 · '+source+' elapsed trial · '+assessment.status);
    console.table(elapsed.reads);
    console.table(elapsed.rows);
    for(const run of controlled)
      console.log('Controlled '+run.rollbackAt+'s · '+run.verdict+' · '+run.failures+' mismatches in '+run.checks+' checks · '+run.id);
    for(const note of [...assessment.issues,...assessment.differences]) console.log('Check · '+note);
    console.log('The experiment checks reproducibility. Each schedule keeps its own verdict.');
  }
  process.exitCode={REPRODUCED:0,DIFFERENT:2,INCONCLUSIVE:3}[assessment.status];
}
