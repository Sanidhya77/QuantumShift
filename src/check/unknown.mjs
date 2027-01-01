// Made-up keys that no library can know. An app should skip them and use the keys that it does know.
// The names are new in each run, so nothing can be written to expect them. None of these keys ever signs a login.
import { randomBytes } from 'node:crypto';

export const ruleName = 'RFC 7517, section 5', ruleLink = 'https://www.rfc-editor.org/rfc/rfc7517#section-5';
const madeUp = () => 'urn:quantumshift:test:'+randomBytes(4).toString('hex');
const bytes = size => randomBytes(size).toString('base64url');
export const unknownKinds = Object.freeze([
  {id:'type', name:'A new key type', detail:'a key type (kty) that does not exist', make:()=>({kty:madeUp(), alg:madeUp(), x:bytes(32)})},
  // Quantum-safe keys share one type, AKP, and differ only in the algorithm name. The next standard will look like this.
  {id:'algorithm', name:'A new quantum-safe algorithm', detail:'the ML-DSA key type (AKP) with an algorithm that does not exist', make:()=>({kty:'AKP', alg:madeUp(), pub:bytes(1312)})},
  {id:'curve', name:'A new elliptic curve', detail:'an elliptic-curve key (EC) on a curve that does not exist', make:()=>({kty:'EC', crv:madeUp(), x:bytes(32), y:bytes(32)})}
]);
export function makeUnknown(id) {
  const kind = unknownKinds.find(kind=>kind.id===id);
  if (!kind) throw Error('Unknown kind of made-up key');
  const kid = 'unknown-'+id+'-'+randomBytes(3).toString('hex');
  return {kid, jwk:{...kind.make(), kid, use:'sig'}};
}

// Tries all the made-up keys at once, which is enough for an app that skips them. Only if that fails, each one is tried alone.
// attempt(ids) publishes a list with these keys and returns {result,reason,status}. With no ids it is the control: a list of known keys only.
// The control must work again after a failure. Otherwise the app may refuse logins for another reason.
export async function* tryUnknown(attempt) {
  const ids = unknownKinds.map(({id})=>id), rest = (from,reason) => ids.slice(from).map(id=>({id, result:'unproven', reason, status:null}));
  const all = yield* attempt(ids);
  if (all.result!=='fail') return {verdict:all.result==='pass' ? 'SKIPS' : 'NOT_PROVEN', reason:all.reason, together:all, checks:ids.map(id=>({id,...all}))};
  const recovers = async function*() { return (yield* attempt([])).result==='pass'; };
  if (!(yield* recovers())) return {verdict:'NOT_PROVEN', reason:'NO_RECOVERY', together:all, checks:rest(0,'NO_RECOVERY')};
  const checks = [];
  for (const [i,id] of ids.entries()) {
    const one = {id,...(yield* attempt([id]))};
    checks.push(one);
    if (one.result==='fail' && i<ids.length-1 && !(yield* recovers())) { checks.push(...rest(i+1,'NO_RECOVERY')); break; }
  }
  return {verdict:'BREAKS', reason:null, together:all, checks};
}
