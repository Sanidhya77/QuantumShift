import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { label } from '../q8/reference.mjs';
import { loadCases } from '../q8/score.mjs';

const pins={
  'plan.json':'735e51331ab3ed5fc6b91b000b7f13bbfcfafe0f6301bf5b0616f34cdd1fde8c',
  'PROTOCOL.md':'e4fcc131fb27c22c05705c1579ccaae92e8765f9c03f3162282d7ccfb61eed4d',
  '../../examples/campus.json':'d4f62f7ef2f0af0f28adb5e6e46aaa50b19b95e4006edbc483b91d3accff88f6',
  '../../examples/retirement.json':'d051f4a2c8008d7c433f92f896900bebd68186603aeec4c262f9b8b3571e3c87',
  '../../research/moltworker/evidence.csv':'4e5f8548c4e54c4d586e66fa9f020b2721f10ead1616d7be28b411298d5c0d36',
  '../../research/rollback/evidence.csv':'f095432a5d22baadd5ea4f4ea35d910197992454ea7322e11406142c29ef0f89',
  '../../challenge/q8-results.json':'a3dcc4996119aa6c629e6994f8163b0a45e2980a3fda2ee31d4bd076d82f895a'
};
const json = file=>JSON.parse(frozen(file));
const verdict = pass=>pass?'READY':'BLOCKED';

function frozen(file) {
  const contents=readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n');
  assert.equal(createHash('sha256').update(contents).digest('hex'),pins[file],'Changed freeze 21a130a · '+file);
  return contents;
}

// Only the two checked-in, unquoted fixture tables use this narrow format.
function table(file) {
  const [header,...lines]=frozen(file).trim().split('\n');
  const fields=header.split(',');
  return lines.map(line=>{
    const values=line.split(',');
    assert.equal(values.length,fields.length);
    return Object.fromEntries(fields.map((field,i)=>[field,values[i]]));
  });
}

function retirementCases(entries) {
  const base=json('../../examples/retirement.json');
  const cases=[];
  for(const [direction,start] of [['forward',0],['rollback',60]]) {
    for(const {seconds,...overrides} of entries) {
      const owner={...base,direction,...overrides};
      owner.lastIssuedAt+=start;
      owner.deadline+=start;
      for(const second of seconds) {
        const {lastIssuedAt:last,lifetimeSeconds:ttl,deadline,mode}=owner;
        const at=second+start, revoke=mode==='revoke';
        const id=[direction,mode,at,deadline,ttl??'unknown'].join('/');
        const eligibility=pass=>at>deadline?'BLOCKED':ttl===null?'INCOMPLETE':
          verdict(revoke?at===last+1:pass);
        const lost=[];
        if(!revoke && ttl!==null) {
          for(let issued=start;issued<=last;issued++) if(issued+ttl>at) lost.push(issued);
        }
        const expected=eligibility(lost.length===0);
        const predictions={first:eligibility(at>=start+ttl),last:eligibility(at>=last+ttl),
          extraSecond:eligibility(at>last+ttl)};
        cases.push({id,owner,plan:{version:1,retireAt:at},expected,predictions,lost,
          grants:Number(revoke && at>last+1), earliest:lost.length && last+ttl<=deadline ? last+ttl : null});
      }
    }
  }
  return cases;
}

function transportCases({caps,deepOffsets}) {
  const matrix=[],boundary=[];
  const archived=table('../../research/moltworker/evidence.csv').filter(row=>row.phase==='matrix');
  function add(group,row,cap,expected) {
    const {profile,alg,mode,route}=row;
    const lines=Number(row.bytes)<=cap && Number(row.cookie)<=4096;
    const parser=Number(row.fieldBytes)+Number(row.pathBytes)<cap;
    group.push({id:[profile,cap,alg,mode,route].join('/'),profile,cap,alg,mode,route,expected,
      predictions:{lines:verdict(lines),parser:verdict(parser),both:verdict(lines && parser)},
      bytes:Number(row.bytes),fieldBytes:Number(row.fieldBytes),pathBytes:Number(row.pathBytes)});
  }
  for(const row of archived) {
    assert.ok(caps.includes(Number(row.cap)) && ['204','431'].includes(row.status));
    add(matrix,row,Number(row.cap),verdict(row.status==='204'));
    if(Number(row.cap)!==caps[0] || row.alg!=='ML-DSA-44' || row.route!=='deep' || row.mode!=='both') continue;
    for(const offset of deepOffsets) {
      const limit=Number(row.fieldBytes)+Number(row.pathBytes)+offset;
      add(boundary,row,limit,verdict(offset>0));
    }
  }
  assert.equal(new Set([...matrix,...boundary].map(x=>x.id)).size,351);
  return {matrix,boundary};
}

export function references() {
  const plan=json('plan.json');
  frozen('PROTOCOL.md');
  frozen('../../challenge/q8-results.json');
  const campus=json('../../examples/campus.json');
  const timing=plan.timing.flatMap(({delays,seconds})=>seconds.map(rollbackAt=>{
    const input={id:'d'+delays.at(-1)+'-'+rollbackAt,owner:{...campus,deliverySeconds:delays},
      plan:{version:1,rollbackAt}};
    return {...input,expected:label(input)};
  }));
  const trace=table('../../research/rollback/evidence.csv').filter(r=>r.ttl==='60');
  const groups={retirement:retirementCases(plan.retirement),...transportCases(plan.transport),
    identity:plan.identity.map(x=>({id:x.scenario,expected:x.verdict,denials:x.denials})),
    timing,q8:loadCases()};
  for(const [name,n] of Object.entries({retirement:20,matrix:324,boundary:27,identity:3,timing:22,q8:20})) {
    assert.equal(groups[name].length,n,name);
    assert.equal(new Set(groups[name].map(row=>row.id)).size,n,name);
  }
  assert.equal(trace.length,150);
  return {groups,trace};
}
