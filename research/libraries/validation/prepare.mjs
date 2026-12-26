// Install historical readers only in a fresh, ignored research directory.
import { execFileSync, execSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../tmp/validation-18/',import.meta.url));
for (const year of ['2024','2026']) {
  const cwd = join(root,year);
  await mkdir(cwd,{recursive:true});
  const lock = await readFile(new URL('./locks/'+year+'.npm.json',import.meta.url));
  const {name,dependencies} = JSON.parse(lock).packages[''];
  await writeFile(join(cwd,'package.json'),JSON.stringify({name,private:true,dependencies}));
  await writeFile(join(cwd,'package-lock.json'),lock);
  execSync('npm ci --ignore-scripts --no-audit --no-fund',{cwd,stdio:'inherit'});
  const pins = fileURLToPath(new URL('./locks/'+year+'.pip.txt',import.meta.url));
  execFileSync(process.env.PYTHON || 'python',['-X','utf8','-m','pip','install','--disable-pip-version-check','--no-compile',
    '--only-binary=:all:','--target','python','--upgrade','--no-deps','-r',pins],{cwd,stdio:'inherit'});
}
