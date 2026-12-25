// Lists which Codex model and effort was set for each request in this project, and the commits made during it.
// Codex keeps this in its own session files. Only times, settings and counts are copied. No prompt, answer or command is.
//
//   node challenge/codex-usage.mjs > challenge/codex-usage.json
//   node challenge/codex-usage.mjs <folder with Codex sessions>
import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const folder = path => basename(String(path ?? '').replaceAll('\\','/')).toLowerCase();
const seconds = time => new Date(time).toISOString().slice(0,19)+'Z';

// One session file. Codex writes one JSON object on each line.
export async function readSession(lines, project) {
  const requests = [];
  let current = null;
  for await (const line of lines) {
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    const {timestamp, type, payload} = entry;
    if (type==='event_msg' && payload?.type==='task_started') requests.push(current = {start:seconds(timestamp), end:null, here:false, settings:[], toolCalls:0});
    else if (!current) continue;
    else if (type==='turn_context') {
      if (folder(payload.cwd)===project) current.here = true;
      const setting = {model:payload.model ?? 'unknown', effort:payload.effort ?? 'unknown'};
      if (!current.settings.some(old=>old.model===setting.model && old.effort===setting.effort)) current.settings.push(setting);
    }
    else if (type==='event_msg' && payload?.type==='task_complete') current.end = seconds(timestamp);
    else if (type==='response_item' && ['function_call','custom_tool_call'].includes(payload?.type)) current.toolCalls++;
  }
  return requests.filter(({here})=>here).map(({here,...rest})=>rest);
}

// A commit belongs to the request that was running when it was made.
export function addCommits(requests, commits) {
  const sorted = requests.toSorted((a,b)=>a.start.localeCompare(b.start)), left = new Set(commits.map(({id})=>id));
  const list = sorted.map((request,i)=>{
    const from = Date.parse(request.start), to = Date.parse(request.end ?? sorted[i+1]?.start ?? request.start);
    const made = commits.filter(({at})=>Date.parse(at)>=from && Date.parse(at)<=to).map(({id})=>id);
    made.forEach(id=>left.delete(id));
    return {...request, commits:made};
  });
  return {requests:list, otherCommits:[...left]};
}

async function main() {
  const sessions = resolve(process.argv[2] ?? join(homedir(),'.codex','sessions'));
  const files = (await readdir(sessions,{recursive:true})).filter(name=>name.endsWith('.jsonl')).sort();
  const requests = [];
  for (const name of files) requests.push(...await readSession(createInterface({input:createReadStream(join(sessions,name),'utf8'), crlfDelay:Infinity}),folder(root)));
  const commits = execFileSync('git',['-C',root,'log','--reverse','--format=%h %aI'],{encoding:'utf8'}).trim().split('\n').map(line=>{ const [id,at] = line.split(' '); return {id,at}; });
  console.log(JSON.stringify({version:1, source:'Codex session files on the owner’s computer', copied:'Times, settings and counts only', ...addCommits(requests,commits)},null,1));
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) await main();
