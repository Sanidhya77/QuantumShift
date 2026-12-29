// node cli.mjs scan FOLDER
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { canRead, scan } from '../../site/packages.mjs';
import { program } from '../program.mjs';

export const usage = `Usage: ${program} scan [FOLDER] [--json]

Looks for login libraries in lock files and similar files, and says which versions refuse every login
when a quantum-safe key joins the key list. It reads files only. It runs nothing and sends nothing.

Exit code 0: no version that we know to break. 2: at least one breaks. 1: nothing to read, or a package file could not be read.`;
// Copies of other people's packages would only repeat what the lock files say.
const skip = new Set(['node_modules','.git','vendor','venv','.venv','site-packages','dist','build','target','bin','obj','.next','.tox']);
const largest = 30e6, deepest = 8;
const labels = {LOCKS_OUT:'Breaks ',DEPENDS_ON_ORDER:'Depends',UNKNOWN:'Unknown',KEEPS_WORKING:'Works  '};

export async function collect(folder) {
  const files = [], skipped = [], folders = [];
  const name = path => relative(folder,path).split(sep).join('/');
  async function walk(at, depth) {
    let entries;
    try { entries = await readdir(at,{withFileTypes:true}); } catch (error) { if (!depth) throw error; folders.push(name(at)); return; }
    for (const entry of entries) {
      const path = join(at,entry.name);
      if (entry.isDirectory()) { if (!skip.has(entry.name)) { if (depth<deepest) await walk(path,depth+1); else folders.push(name(path)); } }
      // Links are not followed, so a scan stays inside the folder.
      else if (entry.isFile() && canRead(entry.name)) {
        if ((await stat(path)).size>largest) skipped.push(name(path));
        else files.push({path:name(path), text:await readFile(path,'utf8')});
      }
    }
  }
  await walk(folder,0);
  return {files, skipped, folders};
}
const data = async name => JSON.parse(await readFile(new URL('../../research/libraries/'+name,import.meta.url),'utf8'));

export async function command(args) {
  let values, positionals;
  try { ({values,positionals} = parseArgs({args, allowPositionals:true, options:{json:{type:'boolean'},help:{type:'boolean'}}})); } catch (error) { throw Error(error.message+'\n\n'+usage); }
  if (values.help) return console.log(usage);
  if (positionals.length>1) throw Error(usage);
  const folder = resolve(positionals[0] ?? '.');
  const {files, skipped, folders} = await collect(folder).catch(()=>{ throw Error('This folder cannot be read: '+folder); });
  const result = {...scan(files,await data('results.json'),await data('releases.json'))};
  result.unreadable.push(...skipped);
  // A script must not take a scan with a missing package file for a pass. Folders that were not opened are only named.
  const partial = result.unreadable.length>0;
  result.unreadable.push(...folders);
  const broken = result.found.filter(({result})=>result==='LOCKS_OUT' || result==='DEPENDS_ON_ORDER');
  process.exitCode = broken.length ? 2 : !result.read.length || partial ? 1 : 0;
  if (values.json) return console.log(JSON.stringify({version:1, ...result},null,2));
  if (!result.read.length) return console.error('No package file found in '+folder+'. Try the folder that holds package-lock.json, requirements.txt, go.mod, pom.xml or a similar file.');
  console.log('\nRead '+result.read.length+' package '+(result.read.length===1 ? 'file' : 'files')+' in '+folder+'\n');
  for (const {result:outcome,package:name,version,file,reason,next,tested} of result.found)
    console.log('  '+labels[outcome]+'  '+name+' '+(version ?? '')+'  in '+file+'\n           '+[reason,next,tested===false && outcome!=='UNKNOWN' && 'Not tested itself. This is what the nearest versions we tested did.'].filter(Boolean).join(' '));
  if (!result.found.length) console.log('  No matching library in the files read. This says nothing about whether your app will keep accepting logins.');
  if (result.unreadable.length) console.log('\nNot read: '+result.unreadable.join(', ')+(partial ? '\nA package file could not be read, so this scan is not complete.' : ''));
  console.log('\nThis compares versions only. It cannot see if your app uses the library to check logins, or how. Test the app itself: '+program+' check-app --help');
}
