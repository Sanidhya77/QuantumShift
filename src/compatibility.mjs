import { z } from 'zod';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { requestSize,profiles } from './request-size.mjs';
import { keyIdentity } from './key-identity.mjs';

export const compatibilityInput=z.discriminatedUnion('scenario',[
  z.strictObject({scenario:z.literal('size'),profile:z.enum(profiles),cap:z.int().min(4096).max(16384)}),
  z.strictObject({scenario:z.literal('identity')})
]);

export async function compatibility(input){
  const rules=compatibilityInput.parse(input);
  const size=rules.scenario==='size';
  const report=size?await requestSize(rules):await keyIdentity();
  const evidence={version:1,node:process.version,scenario:rules.scenario,clock:'controlled',...report};
  const hash=createHash('sha256').update(JSON.stringify(evidence));
  const sources=size?['request-size.mjs']:['key-identity.mjs','../example/course-api.mjs'];
  for(const file of ['compatibility.mjs',...sources,'../package-lock.json']){
    const source=await readFile(new URL(file,import.meta.url),'utf8');
    hash.update(source.replaceAll('\r\n','\n'));
  }
  return {...evidence,id:hash.digest('hex').slice(0,20)};
}
