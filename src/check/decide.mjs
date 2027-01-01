// Turns an app's answers into results. Pure functions, no network.
export const logins = Object.freeze([
  {id:'before', kind:'rsa', name:'RSA login, before the change'},
  {id:'after', kind:'rsa', name:'RSA login, after the new key'},
  {id:'quantum', kind:'quantum', name:'Quantum-safe login'},
  {id:'larger', kind:'padded', name:'Larger login request'},
  {id:'expired', kind:'expired', name:'Expired login'},
  {id:'fake', kind:'fake', name:'Fake login'}
]);

// How apps sign logins today, with the size of one signature in bytes.
export const signers = Object.freeze({RS256:256, RS384:256, RS512:256, PS256:256, ES256:64, ES384:96, EdDSA:64});
// The quantum-safe keys that can join the list, with the size of one signature in bytes (FIPS 204).
export const newSigners = Object.freeze({'ML-DSA-44':2420, 'ML-DSA-65':3309, 'ML-DSA-87':4627});
export const usualNew = 'ML-DSA-44';
// The characters that a signature takes in a login. Base64 turns three bytes into four characters.
export const inLogin = bytes => Math.ceil(bytes*4/3);
export const isRsa = alg => /^[RP]S/.test(alg);
// The texts say RSA. An app that signs in another way sees the name of its own kind instead.
export const inWords = (text, alg='RS256') => isRsa(alg) ? text : text.replace(/\bRSA\b/g,alg);
export const loginName = (id, alg) => inWords(logins.find(login=>login.id===id).name, alg);

// How long a test login is before its signature, up to its last dot. A real one from authentik, a login server, has 1,145
// characters with a name, an email and the usual sign-in details. See research/authentik. Shorter test logins are padded,
// because a short one fits where a real one does not. 0 turns the padding off.
export const usualLength = 1145, longestLength = 8000;
export const isLength = value => Number.isInteger(value) && value>=0 && value<=longestLength;

// Browsers drop a cookie when its name and value are longer than this together.
export const cookieLimit = 4096;

// Long random text, such as a key, a login or an ID. Plain names stay readable, even long ones.
export const looksPrivate = text => /^[0-9a-f]{16,}$/i.test(text) && /\d/.test(text) || (text.length>=20 && /\d/.test(text) && /[a-z]/i.test(text)) || text.length>=48;

// Names the page in reports. A path can hold a login, a key or a person's address, so those parts are hidden.
export function reportPath(address) {
  let pathname;
  // Invalid form values must stay out of the activity log too.
  try { ({pathname} = new URL(address)); } catch { return '[unknown page]'; }
  return pathname.split('/').map(part=>{
    let plain;
    try { plain = decodeURIComponent(part); } catch { return '[hidden]'; }
    return /[^\w.~-]/.test(plain) || looksPrivate(plain) ? '[hidden]' : plain;
  }).join('/');
}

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
  if (answer.mixed) return {meaning:'mixed', result:'fail'};
  // The app never sees this login in real use, whatever it answered here.
  if (answer.dropped && (id==='larger' || (id==='quantum' && mode==='both'))) return {meaning:'large', result:'fail'};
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

// One answer for an app with several processes. They must agree, because a person may reach any of them.
export function together(answers) {
  const kinds = new Map();
  for (const answer of answers) { const got = meaning(answer); kinds.set(got,(kinds.get(got) ?? 0)+1); }
  if (kinds.size===1) return answers.find(({status})=>status!==answers[0].status) ?? answers[0];
  // The answer that differs from "accepted" explains the problem best.
  return {...answers.find(answer=>meaning(answer)!=='accepted'), mixed:Object.fromEntries(kinds)};
}

// forged is the result of the attacks, if they ran. An app that lets in a forged login is never ready.
// unknown is the result of the made-up keys, if they ran. An app that they lock out is not ready for the next new key.
export function verdict(checks, forged=null, unknown=null) {
  if (checks.some(check=>check.result==='fail') && checks.length===logins.length || forged?.verdict==='LETS_IN' || unknown?.verdict==='BREAKS') return 'NOT_READY';
  if (checks.length!==logins.length) return 'NOT_PROVEN';
  return checks.every(check=>check.result==='pass') && (!forged || forged.verdict==='HELD') && (!unknown || unknown.verdict==='SKIPS') ? 'READY' : 'NOT_PROVEN';
}
