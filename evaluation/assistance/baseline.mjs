import { mismatches, verify } from '../../src/review.mjs';

// A bound for this fixture only. Test the changed plan before calling it a correction.
export async function suggest(review) {
  const {rules, change, verdict, missing} = review;
  if (verdict === 'READY') return {reason:'All required checks passed. No edit proposed.'};
  if (missing.length) return {reason:'Complete the missing evidence before changing the plan.'};
  const failed = mismatches(review);
  if (!failed.length || !failed.every(r =>
    r.name === 'restored' && r.actual === 'ERR_JWKS_NO_MATCHING_KEY' && r.lookups === 0)) {
    return {reason:'The failures do not support a timing-only correction. Review the first mismatch.'};
  }
  const retry = Math.min(rules.resolverSeconds,rules.cooldownSeconds);
  const bound = rules.intermediarySeconds + rules.deliverySeconds.at(-1) + retry;
  const rollbackAt = Math.min(bound,rules.lastAllowedRollback);
  if (rollbackAt <= change.rollbackAt)
    return {reason:'No later time fits the approved deadline. Revisit key publication with the owner.'};
  const candidate = await verify(rules,{...change,rollbackAt});
  return {
    reason:'Allow for the intermediary, the longest modeled delivery and the earlier of refresh or retry. Test within the owner deadline.',
    diff:'- rollbackAt = ' + change.rollbackAt + '\n+ rollbackAt = ' + rollbackAt,
    candidate
  };
}
