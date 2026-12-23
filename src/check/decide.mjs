// Turns an app's answers into results. Pure functions, no network.
export const logins = Object.freeze([
  {id:'before', kind:'rsa', name:'RSA login, before the change'},
  {id:'after', kind:'rsa', name:'RSA login, after the new key'},
  {id:'quantum', kind:'quantum', name:'Quantum-safe login'},
  {id:'larger', kind:'padded', name:'Larger login request'},
  {id:'expired', kind:'expired', name:'Expired login'},
  {id:'fake', kind:'fake', name:'Fake login'}
]);

export function expectation(id, mode) {
  if (id==='expired' || id==='fake' || (id==='quantum' && mode==='rsa')) return 'refused';
  return id==='larger' ? 'same' : 'accepted';
}

// What an answer means on its own. Anything not listed is unexpected and can never pass a check.
export function meaning({status}) {
  if (status>=200 && status<300) return 'accepted';
  if ([400,401,403,422].includes(status) || (status>=300 && status<400 && status!==304)) return 'refused';
  if ([413,431,494].includes(status)) return 'large';
  return 'unexpected';
}

export function judge(id, answer, mode, after) {
  const got = meaning(answer), expected = expectation(id, mode);
  if (id==='larger') {
    const same = got===meaning(after) && answer.status===after.status;
    if (same && (got==='accepted' || got==='refused')) return {meaning:got, result:'pass'};
    // Some servers answer 400 or hang up when a header is too long.
    const large = got==='large' || (meaning(after)==='accepted' && (answer.status===400 || answer.problem==='closed'));
    return {meaning:large ? 'large' : got, result:'fail'};
  }
  if (got!==expected) return {meaning:got, result:'fail'};
  // A refusal means nothing while the app also refuses good logins.
  if (expected==='refused' && meaning(after)!=='accepted') return {meaning:got, result:'unproven'};
  return {meaning:got, result:'pass'};
}

export function verdict(checks) {
  if (checks.length!==logins.length) return 'NOT_PROVEN';
  if (checks.some(check=>check.result==='fail')) return 'NOT_READY';
  return checks.every(check=>check.result==='pass') ? 'READY' : 'NOT_PROVEN';
}
