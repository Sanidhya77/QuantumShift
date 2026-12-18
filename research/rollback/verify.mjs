// Run after sessions.mjs for each pinned checkout. Assert the observed outcomes before exporting.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const docs=process.argv.slice(2).map(read)
assert.deepEqual(docs.map(d=>d.version),['6.1.3','6.3.1'])
const [a,b]=docs
assert.deepEqual(a.rows,b.rows)
assert.deepEqual(a.summary,b.summary)
for(const d of docs) {
  assert.equal(d.node,'v24.13.0')
  assert(d.maxBytes<8000)
  assert.equal(d.summary.length,12)
  assert.equal(d.rows.length,225)
  for(const s of d.summary) {
    assert.equal(s.controls,'pass')
    assert.equal(s.tested,s.sweep?75:0)
    assert.equal(s.denied,s.sweep && s.ttl===60 && s.delay===75 ? 13 : 0)
    assert.equal(s.recovered,s.denied)
  }
  for(const r of d.rows) {
    const fails=r.delay===75 && r.ttl===60 && r.warm>=46 && r.warm<=58
    assert.equal(r.status,fails?401:204)
    if(fails) {
      assert.equal(r.reason,'ERR_JWKS_NO_MATCHING_KEY')
      assert.equal(r.lookups,0)
      assert.equal(r.recoveredAt,r.warm+30)
    }
  }
}
for(const [file,denial] of [['wall-clock','warm-C'],['in-flight','slow-C']]) {
  const trace=read(new URL('./'+file+'.json',import.meta.url))
  assert.deepEqual(trace.filter(r=>r.outcome!=='accepted').map(r=>r.name),[denial])
  const miss=trace.find(r=>r.name===denial)
  assert.equal(miss.outcome,'ERR_JWKS_NO_MATCHING_KEY')
  assert.equal(miss.lookups,0)
  assert.equal(trace.at(-1).name,'same-C-retry')
  assert.equal(trace.at(-1).outcome,'accepted')
}
const fields=Object.keys(a.rows[0])
console.log(fields.join(','))
for(const r of a.rows) console.log(fields.map(f=>r[f]).join(','))
