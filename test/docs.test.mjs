import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { sizes } from '../site/docs.mjs';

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
  assert.match(pack,/gpt-6\.3-astra · high \| 36, up to `a5eb3e0`[^]*each of the 27 requests/);
});

test('the sizes on the Docs page are those of real keys, signatures and logins',async()=>{
  const measure = async alg=>{
    const {privateKey,publicKey} = await generateKeyPair(alg), jwk = await exportJWK(publicKey);
    const login = await new SignJWT({role:'student'}).setProtectedHeader({alg,kid:'test',typ:'JWT'}).setIssuer('http://127.0.0.1:4310').setAudience('my-app').setSubject('quantumshift-test-user').setIssuedAt().setExpirationTime('10m').sign(privateKey);
    return {key:Buffer.from(jwk.n ?? jwk.pub,'base64url').length, signature:Buffer.from(login.split('.')[2],'base64url').length, login:login.length};
  };
  const [rsa,pq,larger] = await Promise.all(['RS256','ML-DSA-44','ML-DSA-65'].map(measure));
  for (const part of ['key','signature','login']) assert.deepEqual(sizes[part],[rsa[part],pq[part]],part);
  assert.equal(larger.login,4644);
  assert.ok((await readFile(join(root,'site/index.html'),'utf8')).includes('4,644 characters'));
});
