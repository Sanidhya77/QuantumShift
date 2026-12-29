// Tests a switch plan before anyone follows it: real keys, real logins and a clock that runs fast.
// Twelve model apps remember the key list, as real ones do. They never look again before their time is up, which is the hardest case.
import { on } from 'node:events';
import { Worker } from 'node:worker_threads';
import { minuteAt, moments, signAt } from '../../site/plan.mjs';

const wide = 50, apps = 12;

// The same scale as the drawing on the page. A column starts exactly at each moment of the plan. Times are in seconds.
export function columns(cache, life) {
  const sign = signAt(cache,life), first = Math.round((sign-12)/2);
  const parts = [[0,12,6],[12,sign,first],[sign,80,wide-16-first],[80,96,8],[96,100,2]];
  return parts.flatMap(([start,end,count])=>Array.from({length:count},(_,i)=>{
    const place = k => k===count ? end : start+(end-start)*k/count, second = at => Math.round(minuteAt(cache,life,at)*60);
    return {start:place(i), end:place(i+1), from:second(place(i)), to:second(place(i+1))};
  }));
}

// When each app read the list for the last time before the new key was added. It reads again every `cache` seconds.
export function readTimes(cache, remove) {
  // Include both the last reader to retain RSA and the first reader to lose it.
  const phase = at => at - Math.ceil(at/cache)*cache;
  const times = new Set([-1, phase(remove-1), phase(remove)]);
  for (let part=0; times.size<apps; part++) times.add(-Math.floor(cache*(part%11)/11)-Math.floor(part/11)||0);
  return [...times].sort((a,b)=>a-b);
}

export function scenarios(cache, life) {
  const {sign,remove} = moments(cache,life);
  return [
    {id:'plan', cache, sign, remove},
    // One wrong number: the apps remember the list for twice as long as the owner thinks.
    {id:'longer', cache:cache*2, sign, remove},
    {id:'nowait', cache, sign:0, remove:0}
  ];
}

function assess(scenario, list, rows) {
  const {id,cache,remove} = scenario, minute = second => second/60, bad = [];
  let logins = 0, wronglyAccepted = 0, lastFake = -Infinity;
  for (const {answers} of rows) for (const {at,fresh,oldest,expired,fake} of answers) {
    for (const accepted of [fresh,oldest]) { logins++; if (!accepted) bad.push(at); }
    if (expired) wronglyAccepted++;
    if (fake) lastFake = Math.max(lastFake,at);
    if (fake && at>=(remove+cache)*60) wronglyAccepted++;
  }
  const fakes = list.map(({from,to})=>rows.some(({answers})=>answers.some(({at,fake})=>fake && at>=from && at<to)) ? '1' : '0').join('');
  const next = list.find(({from})=>from>lastFake);
  return {id, logins, refused:bad.length, from:bad.length ? minute(Math.min(...bad)) : null, to:bad.length ? minute(Math.max(...bad)) : null,
    fakes, fakesEnd:next ? minute(next.from) : null, wronglyAccepted, verdict:bad.length || wronglyAccepted ? 'BREAKS' : 'HOLDS'};
}

/* Yields "begin", then for each scenario twelve times "row" and one "scenario", then "done". */
export async function* rehearse({cache, life, signal, list=scenarios(cache,life), model=new URL('model.mjs',import.meta.url)}) {
  const grid = columns(cache,life), summaries = [];
  if (list.filter(item=>item.id==='plan').length!==1) throw Error('Choose exactly one plan to evaluate.');
  // A custom schedule may extend past the page's usual scale. Include its changes in the last cell.
  for (const item of list) {
    const end = Math.max(item.sign+life,item.remove+item.cache);
    grid.at(-1).to = Math.max(grid.at(-1).to,Math.round(end*60)+1);
  }
  yield {type:'begin', cache, life, columns:grid.map(({start,end,from})=>({start,end,minute:from/60})), scenarios:list.map(({id})=>id), apps};
  for (const scenario of list) {
    const [keep,sign,remove] = [scenario.cache,scenario.sign,scenario.remove].map(minute=>Math.round(minute*60)), last = grid.at(-1).to;
    const reads = readTimes(keep,remove), rows = [];
    // The first and the last second of every column, the seconds around each change of this scenario,
    // and the last second in which the last RSA login is still valid.
    const times = [...new Set([...grid.flatMap(({from,to})=>[from,to-1]), ...[0,sign,remove,remove+keep].flatMap(at=>[at-1,at]), sign+life*60-2])].filter(at=>at>=grid[0].from && at<last).sort((a,b)=>a-b);
    const worker = new Worker(model,{workerData:{reads, times, life:life*60, cache:keep, sign, remove}});
    try {
      // `on` keeps the rows that arrive while the reader is busy.
      for await (const [row] of on(worker,'message',{signal})) {
        rows.push(row);
        const cells = grid.map(({from,to})=>row.answers.every(({at,fresh,oldest})=>at<from || at>=to || (fresh && oldest)) ? '1' : '0').join('');
        yield {type:'row', id:scenario.id, app:rows.length-1, read:-row.read/60, cells};
        if (rows.length===reads.length) break;
      }
    } catch (error) {
      if (signal?.aborted) return;
      throw error;
    } finally { await worker.terminate(); }
    summaries.push(assess(scenario,grid,rows));
    yield {type:'scenario', ...summaries.at(-1)};
  }
  yield {type:'done', result:{version:1, at:new Date().toISOString(), cache, life, apps, verdict:summaries.find(row=>row.id==='plan').verdict, node:process.version,
    scenarios:summaries.map(({fakes,...rest})=>rest)}};
}
