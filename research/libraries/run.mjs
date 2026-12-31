// Which login libraries still accept a normal RSA login after a quantum-safe key joins the key list?
// Every check is a new process, as an app is after a restart. Install the libraries first, see README.md.
//
//   node research/libraries/run.mjs <folder with the installed libraries> > research/libraries/results.json
import { resolve } from 'node:path';
import { libraries } from './list.mjs';
import { open, runners } from './measure.mjs';

const folder = resolve(process.argv[2] ?? 'tmp/libraries');

async function main() {
  const {test,close} = await open(folder);
  const only = process.env.ONLY?.split(','), results = [];
  for (const [kind,id,name,now,old] of libraries) {
    if (only && !only.includes(id)) continue;
    const row = {name, language:runners[kind].language, now:await test(kind,id,'now',now), twoYearsOld:await test(kind,id,'2024',old)};
    results.push(row);
    for (const side of [row.now,row.twoYearsOld]) console.error(side.result.padEnd(17), row.language.padEnd(11), name, side.version, side.reason ?? '');
  }
  const lenient = only && !only.includes('jwx') ? null : await test('go','jwx','now','3.5.2',{LENIENT:'1'});
  if (lenient) console.error(lenient.result.padEnd(17),'Go          jwx with WithStrictKeySetParsing(false)');
  close();
  console.log(JSON.stringify({version:1, date:new Date().toISOString().slice(0,10), newKey:'ML-DSA-44, kty AKP', login:'RS256', versions:{now:'newest on 2026-12-25', twoYearsOld:'newest on 2024-12-24'}, results, jwxWithStrictKeySetParsingOff:lenient},null,1));
}
await main();
