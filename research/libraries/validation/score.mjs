// This module receives labels only. No reader imports the original measurements.
import { readFileSync } from 'node:fs';

export const sample = [
  ['node-jose','node-jose'],['python-jose','python-jose'],['jwcrypto','jwcrypto'],
  ['jose','jose'],['jsonwebtoken','jsonwebtoken with jwks-rsa'],['PyJWT','PyJWT']
];
export const editions = {'2024':'twoYearsOld','2026':'now'};
export const orders = ['rsaOnly','newKeyLast','newKeyFirst'];
export const labels = ['accepted','rejected','unsupported-key','inconclusive'];

export function versions(year) {
  const lock = type => readFileSync(new URL('./locks/'+year+'.'+type,import.meta.url),'utf8');
  const node = JSON.parse(lock('npm.json')).packages[''].dependencies;
  const python = Object.fromEntries(lock('pip.txt').trim().split(/\r?\n/).map(line=>line.split('==')));
  return {...python,...node,jsonwebtoken:node.jsonwebtoken+' with '+node['jwks-rsa']};
}

const classify = (last,first)=>last!==first ? 'DEPENDS_ON_ORDER' : first ? 'KEEPS_WORKING' : 'LOCKS_OUT';
export function assess(cases) {
  for (const order of orders) {
    const row = cases?.[order];
    if (!['accepted','rejected','unsupported-key'].includes(row?.valid) ||
        !['rejected','unsupported-key'].includes(row?.comparison)) return 'NOT_PROVEN';
  }
  if (cases.rsaOnly.valid!=='accepted' || cases.rsaOnly.comparison!=='rejected') return 'NOT_PROVEN';
  return classify(cases.newKeyLast.valid==='accepted',cases.newKeyFirst.valid==='accepted');
}

// Recount archived flags, without treating the archive as new measurements.
export function recount(results, side) {
  const counts = {KEEPS_WORKING:0,LOCKS_OUT:0,DEPENDS_ON_ORDER:0};
  if (results.length!==27 || new Set(results.map(r=>r.name)).size!==27) throw Error('Expected 27 distinct readers');
  for (const row of results) {
    const {newKeyLast:last,newKeyFirst:first,result} = row[side];
    if (typeof last!=='boolean' || typeof first!=='boolean' || classify(last,first)!==result)
      throw Error('Inconsistent archive for '+row.name);
    counts[result]++;
  }
  return counts;
}

export function compare(observations, results) {
  const summary = {observations:0,checks:0,matches:0,inconclusive:0,disagreements:0};
  const rows = [];
  for (const [year,side] of Object.entries(editions)) {
    const pins = versions(year);
    for (const [reader,name] of sample) {
      const found = observations.filter(r=>r.year===year && r.reader===reader);
      if (found.length!==1 || found[0].version!==pins[reader]) throw Error('Missing, duplicate or unpinned observation');
      const {version,cases} = found[0];
      if (Object.keys(cases).length!==orders.length || orders.some(order=>{
        const pair = cases[order];
        return !pair || Object.keys(pair).length!==2 || !labels.includes(pair.valid) || !labels.includes(pair.comparison);
      })) throw Error('Missing or invalid measurement');
      const original = results.find(row=>row.name===name)[side];
      const result = assess(cases);
      const agrees = result!=='NOT_PROVEN' && version===original.version && result===original.result &&
        ['newKeyLast','newKeyFirst'].every(key=>(cases[key].valid==='accepted')===original[key]);
      summary.observations++;
      summary.checks+=orders.length*2;
      if (result==='NOT_PROVEN') summary.inconclusive++;
      else if (agrees) summary.matches++;
      else summary.disagreements++;
      rows.push({year,name,version,cases,result,agrees});
    }
  }
  if (rows.length!==observations.length) throw Error('Unexpected observation');
  return {summary,rows};
}
