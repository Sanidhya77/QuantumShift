import { parseArgs } from 'node:util';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readData } from './contract.mjs';
import { verify, mismatches } from './review.mjs';
import { suggest } from './suggest.mjs';
import { migrationBrief } from './brief.mjs';
import { render } from './report.mjs';
import { portable } from './portable/package.mjs';

const exit = {READY:0, BLOCKED:2, INCOMPLETE:3};
const usage = 'Use demo rollback [--json], verify --contract FILE --plan FILE [--json], or suggest --review ID --contract FILE --plan FILE [--json]';

export function regression(rules) {
  return `// From a QuantumShift review. Run from the project root with QS_PLAN set.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

test('required logins survive rollback', async () => {
  assert(process.env.QS_PLAN, 'Set QS_PLAN to the proposal JSON path');
  const { verify, mismatches } = await import(pathToFileURL(resolve('src/review.mjs')).href);
  const plan = JSON.parse(await readFile(process.env.QS_PLAN,'utf8'));
  const result = await verify(${JSON.stringify(rules,null,2)},plan);
  assert.equal(result.verdict,'READY',JSON.stringify(mismatches(result)[0] ?? result.missing));
});
`;
}

function describe(title, r) {
  const fail = mismatches(r)[0];
  return [
    '## ' + title + ' · ' + r.verdict,
    'Review ' + r.id + ' · Rollback at ' + r.change.rollbackAt + ' s · ' + r.histories + ' histories',
    r.failures + ' mismatches · ' + r.denials + ' unexpected denials · ' + r.grants + ' unexpected grants',
    r.policy ? r.policy.passed + '/' + r.policy.required + ' policy controls passed' : 'Policy controls unmeasured',
    fail && 'First mismatch at ' + fail.at + ' s · ' + fail.name + ' · expected ' + fail.expected + ', saw ' + fail.actual,
    fail?.firstRead != null && 'First read ' + fail.firstRead + ' s · Installed ' + (fail.installedAt ?? 'unknown') + ' s · Lookups on this request ' + fail.lookups,
    fail?.actual === 'ERR_JWKS_NO_MATCHING_KEY' && fail.lookups === 0 &&
      'The resolver still had the old key set. It did not retry while cooling down.',
    r.missing.length && 'Missing evidence · ' + r.missing.join(', ')
  ].filter(Boolean).join('\n');
}

export async function command([verb,...args]) {
  const demo = verb === 'demo';
  if (demo && args.shift() !== 'rollback') throw Error(usage);
  const {values} = parseArgs({args,options:{
    contract:{type:'string'}, plan:{type:'string'}, review:{type:'string'}, json:{type:'boolean'}
  }});
  if (demo ? values.contract !== undefined || values.plan !== undefined :
      !values.contract || !values.plan) throw Error(usage);
  if ((verb === 'suggest') !== (values.review !== undefined)) throw Error(usage);
  const owner = await readData(demo ? new URL('../examples/campus.json',import.meta.url) : values.contract);
  const proposal = await readData(demo ? new URL('../examples/rollback.json',import.meta.url) : values.plan);
  const original = await verify(owner,proposal);
  if (verb === 'suggest' && original.id !== values.review) throw Error('Review ID mismatch. Verify the current inputs again.');
  const advice = verb === 'verify' ? undefined : await suggest(original);
  const candidate = advice?.candidate;
  const result = {original,advice,brief:advice && migrationBrief(original,advice)};
  if (values.json) console.log(JSON.stringify(result));
  else {
    const summary = [
      '# QuantumShift · Planned rollback', describe('Submitted plan',original),
      advice?.reason, advice?.diff && '    ' + advice.diff.replaceAll('\n','\n    '),
      candidate && describe('Retested proposal',candidate),
      'Reference adapter only. Synthetic sessions, controlled time and simulated key delivery. No deployment.'
    ].filter(Boolean).join('\n\n');
    await mkdir('out',{recursive:true});
    const path = await mkdtemp(join('out','rollback-'));
    const files = {'review.md':summary+'\n','evidence.json':JSON.stringify(result,null,2),
      'index.html':render(result),'regression.test.mjs':regression(original.rules),
      'regression.zip':await portable(result)};
    if(advice) files['review-brief.md']=result.brief;
    if(candidate) files['retested.json']=JSON.stringify(candidate.change,null,2)+'\n';
    for (const [name,body] of Object.entries(files)) await writeFile(join(path,name),body,{flag:'wx'});
    console.log(summary+'\n\nReport · '+join(path,'index.html')+'\nOffline package · '+join(path,'regression.zip'));
  }
  // Demo success means the expected comparison was reproduced. A review never
  // inherits the proposed fix's verdict.
  process.exitCode = demo ? (original.verdict==='BLOCKED' && candidate?.verdict==='READY' ? 0 : 1)
    : exit[original.verdict];
}
