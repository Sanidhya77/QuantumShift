import { isDeepStrictEqual as equal } from 'node:util';
import { inputs, decision } from './contract.mjs';
import { assessEvidence, rollbackChecks } from './policy.mjs';
import { mismatches, verify } from './review.mjs';
import { preview } from './proposal.mjs';

function event(review,row) {
  const {firstRead,delivery,installedAt,at,ids,status,lookups,actual}=row;
  return {row:review.rows.indexOf(row)+1,firstRead,delivery,installedAt,at,ids,status,lookups,actual};
}

function stale(row) {
  return row.name==='restored' && row.expected==='accepted' && row.status===401 &&
    row.layer==='verification' && row.actual==='ERR_JWKS_NO_MATCHING_KEY' &&
    row.ids==='AB' && row.lookups===0 && Number.isInteger(row.firstRead) &&
    row.installedAt===row.firstRead+row.delivery;
}

// Inputs come from a local verification, never from a submitted report or model.
export async function suggest(review) {
  const {rules,change,rows,verdict,missing}=review;
  const evidence={reviewId:review.id};
  const stop=(status,reason)=>({status,reason,evidence});
  if(missing.length) return stop('incomplete','Supply the missing evidence and rerun verification. '+missing.join(', ')+'.');
  if(verdict==='READY') return stop('unchanged','All required checks passed. No edit proposed.');
  const failed=mismatches(review);
  if(failed.length) evidence.first=event(review,failed[0]);
  if(review.grants) return stop('policy','An unexpected grant requires policy review. Keep the current timing unchanged.');
  if(failed.some(row=>row.name==='deadline'))
    return stop('deadline','The submitted time exceeds the owner deadline. Ask the owner to review the schedule.');
  if(failed.some(row=>row.status===431))
    return stop('transport','HTTP refused a request before verification. Check request size with the ingress owner. Keep the byte limit unchanged.');
  const fresh=rows.find(row=>row.name==='restored' && row.firstRead===null);
  if(!failed.length || !failed.every(stale) || fresh?.actual!=='accepted' || fresh.ids!=='ABC')
    return stop('unsupported','Check key publication and the first mismatch. The evidence does not isolate delayed refresh.');

  const parsed=inputs(rules,change);
  if(parsed.missing.length) return stop('incomplete','Complete the owner timing bounds and rerun verification.');
  const checked=assessEvidence(rollbackChecks(rules,change),rows);
  if(checked.missing.length || !equal(checked.rows,rows) || !equal(checked.policy,review.policy) ||
      decision(checked.rows).verdict!=='BLOCKED')
    return stop('incomplete','Replay coverage is inconsistent. Run verification again.');

  // In this adapter each denied resolver can look up C when either timer expires.
  // The last such installation supplies a lower bound, even for a short warm window.
  const limiting=failed.reduce((a,b)=>b.installedAt>a.installedAt?b:a);
  const retry=Math.min(rules.resolverSeconds,rules.cooldownSeconds);
  const at=limiting.installedAt+retry;
  const deadline=rules.lastAllowedRollback;
  Object.assign(evidence,{fresh:event(review,fresh),limiting:event(review,limiting),
    retrySeconds:retry,earliest:at,deadline,affected:failed.length});
  const basis='Row '+evidence.limiting.row+' fetched AB at '+limiting.firstRead+' s and installed it at '+
    limiting.installedAt+' s. At '+change.rollbackAt+' s it made no lookup and returned HTTP 401. '+
    'The fresh consumer returned HTTP 204. The earlier timer permits a lookup after '+retry+' s.';
  if(at<=change.rollbackAt) return stop('unsupported','The timer cannot explain this denial. Review the lookup evidence.');
  if(at>deadline) return stop('deadline',basis+' The earliest modeled retry at '+at+
    ' s exceeds the '+deadline+' s deadline. Review earlier key publication with the owner.');
  const candidate=await verify(rules,{...change,rollbackAt:at});
  const paired=candidate.rows.find(row=>row.name==='restored' && row.firstRead===limiting.firstRead &&
    row.delivery===limiting.delivery);
  if(paired) evidence.retested=event(candidate,paired);
  if(!paired || paired.actual!=='accepted' || paired.status!==204 || candidate.histories!==review.histories)
    return stop('withheld','The same consumer did not confirm recovery. No edit proposed.');
  return preview(review,candidate,'rollbackAt',at,basis+' All required histories passed at '+at+
    ' s, the earliest passing second for this modeled schedule.',evidence);
}
