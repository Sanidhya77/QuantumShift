import { performance } from 'node:perf_hooks';
import { loadCases, score, summarize } from './score.mjs';

const start = performance.now();
const cases = loadCases();
const { verify } = await import('../../src/review.mjs');
const { suggest } = await import('../../src/suggest.mjs');
const setup = performance.now()-start;
const rows = [];
let replay = 0, assistance = 0, scoring = 0;
for (const input of cases) {
  const before = performance.now();
  const review = await verify(structuredClone(input.owner), structuredClone(input.plan));
  const after = performance.now();
  const suggestion = await suggest(review);
  const finish = performance.now();
  rows.push(score(input,review,suggestion));
  replay += after-before;
  assistance += finish-after;
  scoring += performance.now()-finish;
}
const summary = summarize(rows);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({freeze:'05949fb', summary, rows},null,2));
} else {
  console.table(rows.map(row=>({
    plan:row.id, expected:row.expected, replay:row.predictions.replay, histories:row.histories,
    denials:row.denials, retry:row.retest?.at ?? '-', retest:row.retest?.verdict ?? '-',
    extraSeconds:row.retest?.extraSeconds ?? '-', problems:row.problems.join(', ')
  })));
  console.table(summary.methods);
  console.log('Submitted',summary.submitted);
  console.log('Assistance',summary.assistance);
}
console.error('Q8 milliseconds', {setup, replay, assistance, scoring});
if (summary.disagreements.length) process.exitCode = 1;
