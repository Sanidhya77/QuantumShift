import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';

// Restrict distribution to runtime ESM, metadata and MIT notices.
// Pin the selected bytes as well as checking the npm version in the review lock.
const distributions={
  jose:{license:'LICENSE.md',dirs:['dist/webapi'],digest:'fe6e39a82f03d3cd793e6049e41a4837fdef656ce8c799617f975cfbbd775901'},
  zod:{license:'LICENSE',dirs:['v4/classic','v4/core','v4/locales'],digest:'018fc148ddfac422253dbf0bbc8fa43060523d55baca21198d9f0844e8d50e41'}
};

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export async function runtimeFiles(lock) {
  const files=new Map();
  for(const [pkg,{license,dirs,digest}] of Object.entries(distributions)){
    const base=new URL('../../node_modules/'+pkg+'/',import.meta.url);
    const names=['package.json',license];
    if(pkg==='zod') names.push('index.js');
    for(const dir of dirs){
      const paths=await readdir(new URL(dir+'/',base),{recursive:true});
      for(const path of paths){
        if(path.endsWith('.js')) names.push(dir+'/'+path.replaceAll('\\','/'));
      }
    }
    const hashes=[];
    for(const path of names.sort()){
      const data=await readFile(new URL(path,base));
      files.set('node_modules/'+pkg+'/'+path,data);
      hashes.push([path,sha256(data)]);
    }
    const installed=JSON.parse(files.get('node_modules/'+pkg+'/package.json'));
    if(installed.version!==lock.packages['node_modules/'+pkg].version ||
        sha256(JSON.stringify(hashes))!==digest)
      throw Error('Unexpected '+pkg+' runtime files. Restore the pinned install with npm ci --ignore-scripts.');
  }
  return files;
}
