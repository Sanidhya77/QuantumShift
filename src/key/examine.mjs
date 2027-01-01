// Attack-test a public key. It takes a key that is meant to be public — a PEM,
// a JWK, or a JWKS key list — and says whether a login signed with it could be
// forged, and whether it will still be safe once quantum computers arrive.
// It never asks for, reads or keeps a private key. Nothing it does leaves this computer.
import { X509Certificate, createPublicKey, createHash } from 'node:crypto';
import { b64uToBig, fermat, smallFactor, looksLikeRoca, forgeWithPrimes } from './factor.mjs';

const forgedClaims = () => ({ sub: 'attacker', name: 'Not a real user', role: 'admin', iss: 'forged-by-quantumshift', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 });

// RFC 7638 thumbprint, the standard fingerprint of a key.
function thumbprint(jwk) {
  const order = { RSA: ['e', 'kty', 'n'], EC: ['crv', 'kty', 'x', 'y'], OKP: ['crv', 'kty', 'x'], AKP: ['alg', 'kty', 'pub'] }[jwk.kty];
  if (!order) return null;
  const canonical = '{' + order.map(k => JSON.stringify(k) + ':' + JSON.stringify(jwk[k])).join(',') + '}';
  return createHash('sha256').update(canonical).digest('base64url');
}

// A few well-known public test keys. Their private keys are published, so anyone
// can sign a login that these keys accept. Thumbprints are built in build-known.mjs.
import { knownKeys } from './known.mjs';

const isPrivate = text => /PRIVATE KEY/.test(text) || (/"d"\s*:/.test(text) && /"kty"/.test(text));

// Turn pasted text into a list of public keys as JWK, with where each came from.
export function parseKeys(text) {
  const trimmed = (text ?? '').trim();
  if (!trimmed) throw Error('Paste a public key: a PEM block, a JWK, or a JWKS key list.');
  if (isPrivate(trimmed)) throw Error('That looks like a private key. Paste only the public key — QuantumShift never needs a private key.');
  const fromPem = pem => ({ jwk: createPublicKey({ key: pem, format: 'pem' }).export({ format: 'jwk' }) });
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let data;
    try { data = JSON.parse(trimmed); } catch { throw Error('That is not valid JSON. Paste a JWK, a JWKS key list, or a PEM public key.'); }
    const list = Array.isArray(data) ? data : Array.isArray(data.keys) ? data.keys : [data];
    if (!list.length) throw Error('The key list is empty.');
    return list.map((key, i) => {
      if (!key || typeof key !== 'object' || !key.kty) throw Error('Entry ' + (i + 1) + ' is not a key. A JWK needs a "kty".');
      if (key.d || key.p || key.q) throw Error('Entry ' + (i + 1) + ' holds private numbers. Paste only public keys.');
      const source = key.kid ? 'key "' + key.kid + '"' : list.length > 1 ? 'key ' + (i + 1) : 'this key';
      // RSA, EC and OKP are normalised through the crypto library; ML-DSA (AKP) is kept as given.
      if (key.kty === 'AKP') return { jwk: { ...key }, source };
      try { return { jwk: { ...createPublicKey({ key, format: 'jwk' }).export({ format: 'jwk' }), kid: key.kid, alg: key.alg }, source }; }
      catch { throw Error('Entry ' + (i + 1) + ' is not a public key this tool can read.'); }
    });
  }
  if (/BEGIN CERTIFICATE/.test(trimmed)) return [{ jwk: new X509Certificate(trimmed).publicKey.export({ format: 'jwk' }), source: 'the certificate' }];
  if (/BEGIN [\w ]*PUBLIC KEY/.test(trimmed)) return [fromPem(trimmed)];
  throw Error('Could not read a public key. Paste a PEM public key, a JWK, or a JWKS key list.');
}

const bitLength = big => big.toString(2).length;
// NIST moved these dates on 30 December 2026. Check the page again before a release.
const nist = { rule: 'NIST timeline', link: 'https://csrc.nist.gov/projects/crypto-transitions/timelines' };
const dates = {
  later: 'NIST deprecates it after 2028 and stops allowing it for signing after 2032',
  soon: 'NIST already calls it deprecated and stops allowing it for signing after 2027'
};
const curveDates = { 'P-256': dates.soon, Ed25519: dates.soon, 'P-384': dates.later, 'P-521': dates.later, Ed448: dates.later };
// The date for this curve, or nothing for a curve that we have no date for.
const curveNote = curve => (curveDates[curve] ? ' ' + curveDates[curve] + '.' : '');

// Look at one key and list what is wrong with it.
export function examineKey(jwk, source = 'this key') {
  const findings = [];
  const add = (severity, title, detail, extra = {}) => findings.push({ severity, title, detail, ...extra });
  const known = knownKeys[thumbprint(jwk)];
  let forged = null, quantum = 'classical', kind, bytes = Buffer.alloc(0), size;

  if (jwk.kty === 'RSA') {
    kind = 'RSA';
    const n = b64uToBig(jwk.n), e = b64uToBig(jwk.e), bits = bitLength(n);
    bytes = Buffer.from(jwk.n, 'base64url'); size = bits;
    const tryForge = primes => forgeWithPrimes({ n, e }, primes, forgedClaims());

    if (n % 2n === 0n || e < 3n) add('broken', 'This is not a usable RSA key', 'Its numbers are malformed, so it cannot sign logins safely.');
    if (bits < 1024) add('broken', 'The key is far too short', 'RSA below 1,024 bits can be factored on a laptop. Anyone can work out the private key and sign logins as any user.', nist);
    else if (bits < 2048) add('warn', 'The key is below today’s minimum', bits + '-bit RSA is under the 2,048-bit minimum and is being retired. Move to a 3,072-bit RSA key or, better, a quantum-safe key.', nist);

    const small = smallFactor(n);
    const close = !small && fermat(n);
    if (small) { forged = tryForge(small); add('broken', 'The key has a tiny factor', 'Its modulus divides by ' + small[1 + (small[0] > small[1] ? -1 : 0)] + '. The private key falls out at once.'); }
    else if (close) { forged = tryForge(close); add('broken', 'The two primes are too close together', 'Fermat’s method factored the key in a fraction of a second, because its primes were generated badly. The private key is exposed.', { rule: 'close-prime factoring', link: 'https://en.wikipedia.org/wiki/Fermat%27s_factorization_method' }); }
    else if (looksLikeRoca(n)) add('broken', 'The key carries the ROCA fingerprint', 'It was made by the flawed Infineon library (CVE-2017-15361). Keys with this fingerprint can be factored, so the private key can be recovered.', { rule: 'CVE-2017-15361', link: 'https://en.wikipedia.org/wiki/ROCA_vulnerability' });

    if (!findings.some(f => f.severity === 'broken') && bits >= 2048)
      add('note', 'Strong today, but not quantum-safe', bits + '-bit RSA holds against today’s computers. A future quantum computer would break it. ' + dates.later + '. Plan a switch to ML-DSA-44.', nist);
  } else if (jwk.kty === 'EC') {
    kind = 'EC (' + jwk.crv + ')';
    bytes = Buffer.concat([Buffer.from(jwk.x ?? '', 'base64url'), Buffer.from(jwk.y ?? '', 'base64url')]); size = bytes.length * 8;
    add('note', 'Strong today, but not quantum-safe', 'An elliptic-curve key (' + jwk.crv + ') is safe against today’s computers, but a future quantum computer would break it.' + curveNote(jwk.crv) + ' Plan a switch to ML-DSA-44.', curveDates[jwk.crv] ? nist : {});
  } else if (jwk.kty === 'OKP') {
    kind = jwk.crv === 'Ed25519' || jwk.crv === 'Ed448' ? jwk.crv : 'OKP (' + jwk.crv + ')';
    bytes = Buffer.from(jwk.x ?? '', 'base64url'); size = bytes.length * 8;
    add('note', 'Strong today, but not quantum-safe', kind + ' is safe against today’s computers, but a future quantum computer would break it.' + curveNote(jwk.crv) + ' Plan a switch to ML-DSA-44.', curveDates[jwk.crv] ? nist : {});
  } else if (jwk.kty === 'AKP' || /ML-DSA/.test(jwk.alg ?? '')) {
    kind = jwk.alg || 'ML-DSA'; quantum = 'safe';
    bytes = Buffer.from(jwk.pub ?? '', 'base64url'); size = bytes.length * 8;
    add('ok', 'This key is quantum-safe', 'ML-DSA is one of NIST’s post-quantum signature standards. No known computer, today or with a future quantum computer, can forge logins signed with it.', { rule: 'FIPS 204', link: 'https://csrc.nist.gov/pubs/fips/204/final' });
  } else {
    kind = jwk.kty || 'unknown';
    add('warn', 'Unknown key type', 'QuantumShift could not recognise “' + kind + '”. It can read RSA, EC, Ed25519 and ML-DSA public keys.');
  }

  if (known) add('broken', 'This is a well-known example key', 'It is the ' + known + ' Its private key is published, so anyone can sign a login that this key accepts. Never use an example key in a real system.');

  findings.sort((a, b) => rank[b.severity] - rank[a.severity]);
  const severity = findings.reduce((worst, f) => (rank[f.severity] > rank[worst] ? f.severity : worst), 'ok');
  const verdict = severity === 'broken' ? 'BROKEN' : severity === 'warn' ? 'WEAK' : quantum === 'safe' ? 'QUANTUM_SAFE' : 'CLASSICAL';
  return { source, kind, quantum, bits: size, verdict, findings, forged, thumbprint: thumbprint(jwk), digits: toDigits(bytes) };
}

const rank = { ok: 0, note: 1, warn: 2, broken: 3 };
// Each byte becomes one of four tones, for the block drawing on the page.
const toDigits = buffer => { let out = ''; for (const byte of buffer) out += byte >> 6; return out; };

export function examine(text) {
  const keys = parseKeys(text);
  const results = keys.map(({ jwk, source }) => examineKey(jwk, source));
  const order = { BROKEN: 0, WEAK: 1, CLASSICAL: 2, QUANTUM_SAFE: 3 };
  const verdict = results.map(r => r.verdict).sort((a, b) => order[a] - order[b])[0];
  return { verdict, keys: results };
}
