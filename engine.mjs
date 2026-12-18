import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { createTwoFilesPatch, applyPatch } from 'diff';
import { makeIssuer, verifier, transport } from './example/course-api.mjs';

export const targets = ['ML-DSA-44','ML-DSA-65','ML-DSA-87'];
export const basePath = new URL('./example/auth-policy.mjs', import.meta.url);
const file = 'example/auth-policy.mjs';
const schema = z.strictObject({
  issuer: z.literal('https://campus.example'), audience: z.literal('course-api'),
  signWith: z.literal('RS256'), publishKeys: z.tuple([z.literal('RS256')]),
  verifyWith: z.tuple([z.literal('RS256')]),
  maxHeaderBytes: z.number().int().min(512).max(32768),
  lifetimeSeconds: z.number().int().min(600).max(86400)
});

// Read the supported declarative module as data, without importing arbitrary source.
export function parsePolicy(source) {
  const match = /^export default (\{[\s\S]*\});\s*$/.exec(source);
  if (!match) throw new Error('Expected a literal export default JSON policy');
  return JSON.parse(match[1]);
}
export function inspect(source, target) {
  z.enum(targets).parse(target);
  const current = schema.parse(parsePolicy(source));
  const line = key => source.slice(0,source.indexOf(JSON.stringify(key))).split('\n').length;
  const findings = [
    ['signWith', 'The issuer signs only with RSA. Change issuance after verifier readiness.'],
    ['publishKeys', 'The public key set lacks the target key. Publish it before switching.'],
    ['verifyWith', 'The API allows only RS256. Add the approved algorithm for the overlap.'],
    ['maxHeaderBytes', 'Measure the full request against the configured HTTP header budget.']
  ].map(([key,detail]) => ({file, line:line(key), key, value:current[key], detail}));
  return {current, findings};
}
function encode(p) {
  const lines = Object.entries(p).map(([key,value]) => '  "' + key + '": ' + JSON.stringify(value));
  return 'export default {\n' + lines.join(',\n') + '\n};\n';
}

export async function audit(target = 'ML-DSA-44') {
  const original = (await readFile(basePath,'utf8')).replaceAll('\r\n','\n');
  const {current, findings} = inspect(original, target);
  const both = ['RS256',target];
  const prepared = {...current, verifyWith:both, publishKeys:both};
  const overlap = {...prepared, signWith:target};
  const final = {...overlap, verifyWith:[target], publishKeys:[target]};
  const source = {prepare:encode(prepared), switch:encode(overlap), rollback:encode(prepared), retire:encode(final)};
  const patch = createTwoFilesPatch('a/'+file, 'b/'+file, original, source.switch);
  const patched = applyPatch(original,patch);
  if (patched !== source.switch) throw new Error('Patch did not reproduce the tested candidate');
  const next = parsePolicy(patched);
  const rollback = parsePolicy(source.rollback);
  const retired = parsePolicy(source.retire);
  const issuer = await makeIssuer(both);
  const baselineKeys = issuer.published(current);
  const fullKeys = issuer.published(parsePolicy(source.prepare));
  const start = 1800000000;
  const at = start + 60, undo = at + 60;
  const expires = at + current.lifetimeSeconds;
  const oldToken = await issuer.issue(current,start);
  const newToken = await issuer.issue(next,at);
  const wrongAudience = await issuer.issue(next,at,'other-api');
  const restored = await issuer.issue(rollback,undo);
  const old = verifier(current,baselineKeys);
  const warm = verifier(next,baselineKeys);
  const cold = verifier(next,fullKeys);
  const reverted = verifier(rollback,issuer.published(rollback));
  const onlyNew = verifier(retired,issuer.published(retired));
  const checks = [];
  function check(phase,name,actual,expected) {
    checks.push({phase,name,actual,expected,pass: actual === expected});
  }
  check('Baseline','Original RSA login',await old.verify(oldToken,start),'accepted');
  check('Baseline','Original HTTP request',await transport(oldToken,current.maxHeaderBytes),204);
  // Bad deployment choices are deliberately compared with the required outcome.
  check('Direct switch','New token on unchanged API',await old.verify(newToken,at),'accepted');
  check('Direct switch','Updated API with stale keys',await warm.verify(newToken,at),'accepted');
  check('Direct switch','New token after full software rollback',await old.verify(newToken,undo),'accepted');

  warm.refresh(fullKeys);
  check('Candidate','RSA with mixed public keys',await verifier(current,fullKeys).verify(oldToken,at),'accepted');
  check('Candidate','New HTTP request',await transport(newToken,next.maxHeaderBytes),204);
  check('Candidate','New token on refreshed API',await warm.verify(newToken,at),'accepted');
  check('Candidate','New token on restarted API',await cold.verify(newToken,at),'accepted');
  check('Candidate','Existing RSA session during overlap',await cold.verify(oldToken,at),'accepted');
  check('Candidate','New token after issuer rollback',await reverted.verify(newToken,undo),'accepted');
  check('Candidate','New RSA login after issuer rollback',await reverted.verify(restored,undo),'accepted');
  check('Candidate','Last second before expiry',await reverted.verify(newToken,expires-1),'accepted');
  check('Candidate','At expiry',await reverted.verify(newToken,expires),'ERR_JWT_EXPIRED');
  check('Candidate','Wrong audience',await cold.verify(wrongAudience,at),'ERR_JWT_CLAIM_VALIDATION_FAILED');
  const parts = newToken.split('.');
  parts[2] = (parts[2][0] === 'A' ? 'B' : 'A') + parts[2].slice(1);
  check('Candidate','Changed signature',await cold.verify(parts.join('.'),at),'ERR_JWS_SIGNATURE_VERIFICATION_FAILED');
  // Separate forward-only branch. Never infer retirement time from the rollback branch.
  const cutoff = start + current.lifetimeSeconds;
  // An unexpired control isolates algorithm refusal from expiry.
  const rsaControl = await issuer.issue(current,at);
  check('Candidate','RSA refused by final policy',await onlyNew.verify(rsaControl,cutoff),'ERR_JOSE_ALG_NOT_ALLOWED');
  check('Candidate','Target still valid at RSA cutoff',await onlyNew.verify(newToken,cutoff),'accepted');
  const ready = checks.filter(c=>c.phase !== 'Direct switch').every(c=>c.pass);
  const digest = createHash('sha256').update(JSON.stringify({original,target,source,checks,
    node:process.version, lock:await readFile(new URL('./package-lock.json',import.meta.url),'utf8'),
    engine:await readFile(new URL(import.meta.url),'utf8'),
    api:await readFile(new URL('./example/course-api.mjs',import.meta.url),'utf8')})).digest('hex').slice(0,20);
  return {target, current, findings, checks, ready, digest, patch, source,
    bytes:{rsa:oldToken.length,target:newToken.length}, remaining:expires-undo};
}
