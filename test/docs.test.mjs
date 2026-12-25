import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..',import.meta.url));
const skip = /(^|[\\/])(node_modules|\.git|\.agents|tmp|out|papers|scopus)([\\/]|$)/;

test('every link between the notes opens a file that is in the project', async()=>{
  const files = (await readdir(root,{recursive:true})).filter(name=>name.endsWith('.md') && !skip.test(name)), broken = [];
  assert.ok(files.length>20);
  for (const file of files) for (const [,link] of (await readFile(join(root,file),'utf8')).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|#|mailto:)/.test(link)) continue;
    await access(join(root,dirname(file),link.split('#')[0])).catch(()=>broken.push(file+' → '+link));
  }
  assert.deepEqual(broken,[]);
});

test('the evidence pack matches the record of Codex requests', async()=>{
  const {requests} = JSON.parse(await readFile(join(root,'challenge/codex-usage.json'),'utf8')), pack = await readFile(join(root,'challenge/EVIDENCE-PACK.md'),'utf8');
  const first = requests.filter(({start})=>start<'2026-12-22');
  assert.equal(first.length,27);
  assert.equal(first.flatMap(({commits})=>commits).length,36);
  for (const {settings} of first) assert.deepEqual(settings,[{model:'gpt-6.3-astra',effort:'high'}]);
  assert.match(pack,/gpt-6\.3-astra · high \| 36, up to `74b7ada`[^]*each of the 27 requests/);
});
