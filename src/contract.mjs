import { z } from 'zod';
import { open } from 'node:fs/promises';

const seconds = z.int().min(0).max(300);
const bound = seconds.nullish().transform(v => v ?? null);
const contract = z.strictObject({
  version: z.literal(1),
  target: z.literal('ML-DSA-44'),
  lifetimeSeconds: z.int().min(600).max(86400),
  headerBytes: z.int().min(512).max(32768),
  lastAllowedRollback: bound,
  intermediarySeconds: bound,
  resolverSeconds: bound,
  cooldownSeconds: bound,
  lastWarmSecond: z.int().min(0).max(119).nullish().transform(v => v ?? null),
  deliverySeconds: z.array(z.int().min(0).max(4)).min(1).max(3)
    .refine(a => a[0] === 0 && a.every((v,i) => !i || v > a[i-1])).nullish().transform(v => v ?? null)
});
const plan = z.strictObject({version:z.literal(1), rollbackAt:seconds});

// Only the owner contract defines coverage. A proposal cannot supply its own verdict.
export function inputs(owner, proposal) {
  const rules = contract.parse(owner);
  const change = plan.parse(proposal);
  const missing = [];
  for (const name of ['lastAllowedRollback','intermediarySeconds','resolverSeconds',
    'cooldownSeconds','lastWarmSecond','deliverySeconds']) {
    if (rules[name] === null) missing.push(name);
  }
  if (!missing.length && (rules.lastWarmSecond > change.rollbackAt ||
      rules.lastWarmSecond < rules.deliverySeconds.at(-1)))
    missing.push('Warm-up must finish by rollback for every required history');
  return {rules,change,missing};
}

export async function readData(path) {
  const handle = await open(path,'r');
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > 16384) throw new Error('Expected a JSON file up to 16 KiB');
    return JSON.parse(await handle.readFile('utf8'));
  } finally { await handle.close(); }
}

export const expected = Object.freeze({
  prior: 'accepted', active: 'accepted', restored: 'accepted', warm: 'accepted',
  beforeExpiry: 'accepted', expired: 'ERR_JWT_EXPIRED',
  wrongIssuer: 'ERR_JWT_CLAIM_VALIDATION_FAILED',
  wrongAudience: 'ERR_JWT_CLAIM_VALIDATION_FAILED',
  changedSignature: 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED'
});

export function decision(rows, missing = []) {
  const failures = rows.filter(r => r.expected !== r.actual);
  const grants = failures.filter(r => r.actual === 'accepted').length;
  const denials = failures.filter(r => r.expected === 'accepted').length;
  const verdict = failures.length ? 'BLOCKED' : missing.length || !rows.length ? 'INCOMPLETE' : 'READY';
  return {verdict, grants, denials, failures:failures.length, missing};
}
