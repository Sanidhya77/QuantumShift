// Summarize the two raw replay outputs. Count unique scenarios, not repetitions.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const files = process.argv.slice(2)
assert.equal(files.length,2)
const docs = files.map(f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,'')))
assert.deepEqual(docs.map(d=>d.version),['6.1.3','6.3.1'])
const {rows} = docs[0]
assert.deepEqual(rows,docs[1].rows)
const byRun = n=>rows.filter(r=>r.run===n).map(({run,...r})=>r)
const sample = byRun(1)
assert.equal(sample.length,336)
for (const n of [2,3]) assert.deepEqual(byRun(n),sample)
const matrix = sample.filter(r=>r.phase==='matrix')
assert.equal(new Set(matrix.map(r=>[r.profile,r.route,r.alg,r.mode,r.cap].join('/'))).size,324)
const target = matrix.filter(r=>r.cap===8000 && r.alg==='ML-DSA-44')
const count = (data,fn)=>data.filter(fn).length
const denied = r=>r.status===431
assert.equal(count(target,denied),7)
assert.equal(count(target,r=>r.sampled && (denied(r)||!r.staticPass)),0)
assert.equal(count(target,r=>!r.staticPass),6)
assert.equal(count(target,r=>denied(r)&&r.staticPass),1)
assert.equal(count(matrix,r=>r.status!==204 && !denied(r)),0)
assert.equal(count(matrix,r=>denied(r) && (r.cap!==8000 || r.alg!=='ML-DSA-44' || r.mode!=='both')),0)
for(const r of matrix) {
  assert.equal(denied(r),r.fieldBytes+r.pathBytes>=r.cap)
  assert.equal(r.hit,denied(r)?0:1)
  assert.equal(r.lookups,r.hit)
  assert.equal(r.assetReads,r.route==='root'?0:r.hit)
}
const miss = target.find(r=>denied(r)&&r.staticPass)
assert.deepEqual([miss.profile,miss.route,miss.bytes],['utf8-32','deep',7961])
const fields = ['phase','at','profile','alg','mode','route','cap','sampled','tokenBytes','cookie','bytes','fieldBytes','pathBytes','staticPass','expected','status','hit','lookups','assetReads','reason']
console.log(fields.join(','))
for(const r of sample) {
  const row = {cap:8000,expected:204,...r}
  console.log(fields.map(k=>row[k]??'').join(','))
}
