import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { expand,label } from '../q8/reference.mjs';

export function freshCases() {
  const pins={
    'baseline.mjs':'657e7f32410028ab90f49d4e0e0c7170758cab322b4e703d634928b21ae490ab',
    'labels.json':'83322b9e466e4b1d89eb699bfce1d9cdc9f54b2fe72775be52961bfa320e6768',
    'profiles.json':'fc50ee989fc8a0397a0f4ac3a6ea044761dee037b2f0eb881e95fe1ba6590375',
    'PROTOCOL.md':'1a4218d22779dd054dc65ba7cf0eabc2ff956ee5aca44f9c758863187b5b272d'
  };
  const data={};
  for(const [name,pin] of Object.entries(pins)) {
    const bytes=readFileSync(new URL(name,import.meta.url),'utf8').replaceAll('\r\n','\n');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),pin,name);
    if(name.endsWith('.json')) data[name]=JSON.parse(bytes);
  }
  const inputs=expand(data['profiles.json']);
  const labels=data['labels.json'];
  assert.deepEqual(inputs.map(label),labels);
  assert.equal(new Set(inputs.map(x=>x.id)).size,16);
  return inputs.map((input,i)=>({...input,expected:labels[i]}));
}
