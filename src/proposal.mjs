import { isDeepStrictEqual as equal } from 'node:util';

// Only a complete, passing retest earns an editable preview. No file operations.
export function preview(original,candidate,field,at,reason,evidence) {
  const from=original.change[field];
  const deadline=field==='rollbackAt' ? original.rules.lastAllowedRollback : original.rules.deadline;
  const safe=original.verdict==='BLOCKED' && !original.grants && !original.missing.length &&
    Number.isInteger(at) && at>from && at<=deadline &&
    equal(candidate.rules,original.rules) && equal(candidate.change,{...original.change,[field]:at}) &&
    candidate.verdict==='READY' && !candidate.missing.length && !candidate.failures &&
    !candidate.grants && !candidate.denials && candidate.rows.length===original.rows.length &&
    candidate.rows.every(row=>row.expected===row.actual) &&
    candidate.policy?.passed>0 && equal(candidate.policy,original.policy) &&
    candidate.policy.passed===candidate.policy.required;
  if(!safe) return {
    status:'withheld',reason:'The retest did not confirm the change under the same requirements. Keep the submitted plan blocked.',
    evidence,attempt:{id:candidate.id,verdict:candidate.verdict,failures:candidate.failures,missing:candidate.missing}
  };
  return {
    status:'verified', reason, evidence,
    diff:'- '+field+' = '+from+'\n+ '+field+' = '+at,
    patch:[{op:'test',path:'/'+field,value:from},{op:'replace',path:'/'+field,value:at}],
    candidate
  };
}
