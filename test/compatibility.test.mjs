import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compatibility } from '../src/compatibility.mjs';
import { profiles } from '../src/request-size.mjs';
import { listen } from '../src/dashboard.mjs';

const example={scenario:'size',profile:'utf8-32',cap:8000};
function redacted(report){
  assert.doesNotMatch(JSON.stringify(report),/eyJ[A-Za-z0-9_-]{12}|PRIVATE KEY|Bearer |CF_Authorization|student|127\.0\.0\.1|thumbprint|"jwk"|"kid"|@/);
}

test('Q3 reproduces all 324 saved transport counts, parser decisions and HTTP statuses',async()=>{
  const csv=await readFile(new URL('../research/moltworker/evidence.csv',import.meta.url),'utf8');
  const [header,...lines]=csv.trim().split(/\r?\n/);
  const fields=header.split(',');
  const cases=new Map();
  const id=r=>[r.profile,r.cap,r.alg,r.route,r.mode].join('/');
  for(const line of lines.filter(x=>x.startsWith('matrix,'))){
    const values=line.split(',');
    const row=Object.fromEntries(fields.map((k,i)=>[k,values[i]]));
    cases.set(id(row),row);
  }
  assert.equal(cases.size,324);
  let failures=0;
  for(const profile of profiles){
    for(const cap of [8000,16384]){
      const report=await compatibility({scenario:'size',profile,cap});
      redacted(report);
      assert.equal(report.controlsReady,true);
      assert.equal(report.baselineReady,true);
      assert.equal(report.headerOnlyReady,true);
      for(const r of report.rows.filter(r=>r.probe==='login')){
        const key=id({...r,profile,cap});
        const expected=cases.get(key);
        assert.ok(expected,key);
        for(const k of ['bytes','tokenBytes','cookie','fieldBytes','pathBytes','status'])
          assert.equal(r[k],Number(expected[k]),key+' '+k);
        assert.equal(r.headersFit,expected.staticPass==='true');
        assert.equal(r.parserFit,r.status!==431);
        assert.equal(r.entered,expected.hit==='1');
        assert.equal(r.actual,r.entered?'accepted':'HTTP_431');
        if(!r.entered)failures++;
        cases.delete(key);
      }
    }
  }
  assert.equal(cases.size,0);
  assert.equal(failures,7);
});

test('Q3 separates request limits from authentication and preserves both controls',async()=>{
  const r=await compatibility(example);
  const selected=r.rows.filter(x=>x.alg==='ML-DSA-44' && x.mode==='both');
  assert.deepEqual(selected.map(x=>[x.route,x.parserBytes,x.status,x.entered]),[
    ['root',7918,204,true],['admin',7925,204,true],['deep',8030,431,false]
  ]);
  assert.equal(r.verdict,'BLOCKED');
  assert.equal(r.cap,8000);
  assert.equal(r.nameBytes,96);
  assert.deepEqual(r.rows.filter(x=>x.probe!=='login').map(x=>x.actual),
    ['ERR_JWT_EXPIRED','ERR_JWT_CLAIM_VALIDATION_FAILED']);
  const exact=await compatibility({...example,cap:8030});
  assert.equal(exact.verdict,'BLOCKED');
  const above=await compatibility({...example,cap:8031});
  assert.equal(above.verdict,'READY');
  const tight=await compatibility({...example,cap:4096});
  assert.equal(tight.controlsReady,false);
  assert.equal(tight.headerOnlyReady,false);
  assert.equal(tight.verdict,'BLOCKED');
  assert.equal((await compatibility(example)).id,r.id);
});

test('Q4 detects changed public material, keeps the time control and checks overlap after refresh',async()=>{
  const report=await compatibility({scenario:'identity'});
  redacted(report);
  const [bad,retained,rotation]=report.cases;
  assert.equal(bad.conflict,true);
  assert.equal(bad.sameId,true);
  assert.equal(bad.sameMaterial,false);
  assert.equal(bad.verdict,'BLOCKED');
  const fail='ERR_JWS_SIGNATURE_VERIFICATION_FAILED',ok='accepted';
  assert.deepEqual(bad.rows.map(r=>[r.at,r.cached,r.fresh,r.refreshed]),[
    [61,ok,fail,fail],[63,fail,ok,ok],[63,ok,fail,fail]
  ]);
  assert.equal(retained.verdict,'READY');
  assert.ok(retained.sameId && retained.sameMaterial && !retained.conflict);
  assert.equal(rotation.verdict,'BLOCKED');
  assert.equal(rotation.rows[1].cached,'ERR_JWKS_NO_MATCHING_KEY');
  assert.ok(!rotation.sameId && !rotation.sameMaterial && rotation.overlapReady);
  assert.ok(rotation.rows.every(x=>x.fresh===ok && x.refreshed===ok));
  assert.deepEqual(await compatibility({scenario:'identity'}),report);
});

test('dashboard accepts only bounded, local compatibility requests',async t=>{
  const {server,origin}=await listen();
  t.after(()=>server.close());
  const url=origin+'/api/compatibility';
  const post=(input,from=origin)=>fetch(url,{method:'POST',body:JSON.stringify(input),
    headers:{origin:from,'content-type':'application/json'}});
  assert.equal((await fetch(url)).status,404);
  assert.equal((await post(example,'https://other.invalid')).status,403);
  for(const input of [{...example,cap:4095},{...example,cap:16385},{...example,cap:8000.5},
    {...example,profile:'unknown'},{...example,url:'never'}, {scenario:'identity',key:'never'}]){
    const response=await post(input);
    assert.equal(response.status,400);
    assert.doesNotMatch(await response.text(),/never/);
  }
  for(const input of [example,{scenario:'identity'}]){
    const response=await post(input);
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),await compatibility(input));
  }
});
