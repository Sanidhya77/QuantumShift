import { Worker } from 'node:worker_threads';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { inputs, decision } from './contract.mjs';

async function run(data) {
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), {workerData:data,execArgv:[]});
  return new Promise((resolve,reject) => {
    let rows;
    worker.once('message', value=>{rows=value;});
    worker.once('error',reject);
    worker.once('exit',code => {
      if (code || !rows) reject(new Error('Replay ended before returning evidence'));
      else resolve(rows);
    });
  });
}

async function reviewId(result) {
  const hash = createHash('sha256').update(JSON.stringify(result));
  for (const file of ['contract.mjs','worker.mjs','review.mjs','../package-lock.json']) {
    const source = await readFile(new URL(file,import.meta.url),'utf8');
    hash.update(source.replaceAll('\r\n','\n'));
  }
  return hash.digest('hex').slice(0,20);
}

export async function verify(owner, proposal) {
  const {rules,change,missing} = inputs(owner,proposal);
  const rows = missing.length ? [] : await run({rules,change});
  const histories = rows.filter(r=>r.name === 'warm').length;
  if (!missing.length) {
    const required = rules.deliverySeconds.reduce((n,d)=>n + rules.lastWarmSecond + 1 - d,0);
    if (histories !== required || rows.length !== required*4 + 12) missing.push('Partial replay');
  }
  if (rules.lastAllowedRollback !== null && change.rollbackAt > rules.lastAllowedRollback)
    rows.push({name:'deadline',layer:'policy',at:change.rollbackAt,expected:'on time',actual:'late'});
  const result = {
    version:1, node:process.version, clock:'controlled', rules, change, histories,
    ...decision(rows,missing), rows
  };
  return {...result, id:await reviewId(result)};
}

export function mismatches(result) {
  return result.rows.filter(r=>r.actual !== r.expected);
}
