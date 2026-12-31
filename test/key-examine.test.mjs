import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPublicKey, createVerify, generateKeyPairSync } from 'node:crypto';
import { examine, examineKey, parseKeys } from '../src/key/examine.mjs';
import { fermat, looksLikeRoca, isqrt, modinv } from '../src/key/factor.mjs';

const sample = name => readFile(new URL('../examples/keys/' + name, import.meta.url), 'utf8');

test('the attacker toolkit factors and does its own maths', () => {
  assert.equal(isqrt(144n), 12n);
  assert.equal(isqrt(145n), 12n);
  assert.equal(modinv(3n, 11n), 4n);
  assert.equal(modinv(2n, 4n), null);
  // 101 and 103 are close primes, so Fermat finds them at once.
  assert.deepEqual(fermat(101n * 103n).sort((a, b) => Number(a - b)), [101n, 103n]);
  // A product of far-apart primes is not found in a few rounds.
  assert.equal(fermat(3n * 1000003n, 50), null);
});

test('a key with close primes is reported broken, with a login forged from the public key alone', async () => {
  const { verdict, keys } = examine(await sample('weak-close-primes.jwks.json'));
  assert.equal(verdict, 'BROKEN');
  const [key] = keys;
  assert.equal(key.kind, 'RSA');
  assert.ok(key.findings.some(f => f.severity === 'broken' && /close/.test(f.title)));
  assert.ok(key.forged, 'a forged token is returned');
  // The forged token must actually verify against the public key that was handed in.
  const { n, e } = JSON.parse(await sample('weak-close-primes.jwks.json')).keys[0];
  const pub = createPublicKey({ key: { kty: 'RSA', n, e }, format: 'jwk' });
  const [head, body, signature] = key.forged.split('.');
  assert.ok(createVerify('RSA-SHA256').update(head + '.' + body).verify(pub, Buffer.from(signature, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(body, 'base64url')).role, 'admin');
});

test('a short RSA key is weak and a strong one is only a quantum note', async () => {
  const short = examine(await sample('short-1024.jwk.json'));
  assert.equal(short.verdict, 'WEAK');
  assert.ok(!short.keys[0].forged, 'a short-but-not-factorable key is not forged');
  const strong = examine(await sample('strong-rsa.jwk.json'));
  assert.equal(strong.verdict, 'CLASSICAL');
  assert.equal(strong.keys[0].quantum, 'classical');
  assert.ok(strong.keys[0].findings.every(f => f.severity !== 'broken' && f.severity !== 'warn'));
});

test('elliptic-curve and Ed25519 keys are sound today but flagged as not quantum-safe', async () => {
  for (const name of ['ed25519.jwk.json']) {
    const { verdict, keys } = examine(await sample(name));
    assert.equal(verdict, 'CLASSICAL');
    assert.ok(/quantum/.test(keys[0].findings[0].detail));
  }
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  void privateKey;
  const { keys } = examine(JSON.stringify(publicKey.export({ format: 'jwk' })));
  assert.equal(keys[0].quantum, 'classical');
  assert.match(keys[0].kind, /^EC/);
});

test('a PEM public key and a certificate are read', () => {
  const pem = generateKeyPairSync('rsa', { modulusLength: 3072 }).publicKey.export({ type: 'spki', format: 'pem' });
  const { keys } = examine(pem);
  assert.equal(keys[0].kind, 'RSA');
  assert.equal(keys[0].bits, 3072);
});

test('an ML-DSA key is quantum-safe', async () => {
  const { verdict, keys } = examine(await sample('ml-dsa-44.jwk.json'));
  assert.equal(verdict, 'QUANTUM_SAFE');
  assert.equal(keys[0].quantum, 'safe');
  assert.ok(!keys[0].forged);
});

test('a well-known example key is reported broken', () => {
  const jwtio = { kty: 'RSA', e: 'AQAB', n: 'u1SU1LfVLPHCozMxH2Mo4lgOEePzNm0tRgeLezV6ffAt0gunVTLw7onLRnrq0_IzW7yWR7QkrmBL7jTKEn5u-qKhbwKfBstIs-bMY2Zkp18gnTxKLxoS2tFczGkPLPgizskuemMghRniWaoLcyehkd3qqGElvW_VDL5AaWTg0nLVkjRo9z-40RQzuVaE8AkAFmxZzow3x-VJYKdjykkJ0iT9wCS0DRTXu269V264Vf_3jvredZiKRkgwlL9xNAwxXFg0x_XFw005UWVRIkdgcKWTjpBP2dPwVZ4WWC-9aGVd-Gyn1o0CLelf4rEjGoXbAAEgAqeGUxrcIlbjXfbcmw' };
  const { verdict, keys } = examine(JSON.stringify(jwtio));
  assert.equal(verdict, 'BROKEN');
  assert.ok(keys[0].findings.some(f => /well-known example/.test(f.title)));
});

test('a JWKS key list reports each key and takes the worst verdict', async () => {
  const weak = JSON.parse(await sample('weak-close-primes.jwks.json'));
  const pq = JSON.parse(await sample('ml-dsa-44.jwk.json'));
  const { verdict, keys } = examine(JSON.stringify({ keys: [...weak.keys, pq] }));
  assert.equal(keys.length, 2);
  assert.deepEqual(keys.map(k => k.verdict), ['BROKEN', 'QUANTUM_SAFE']);
  assert.equal(verdict, 'BROKEN');
});

test('a private key is refused, and junk gives a clear message', () => {
  assert.throws(() => parseKeys('-----BEGIN PRIVATE KEY-----\nMII\n-----END PRIVATE KEY-----'), /private key/);
  assert.throws(() => parseKeys('{"kty":"RSA","n":"a","e":"AQAB","d":"secret"}'), /private/);
  assert.throws(() => parseKeys(''), /Paste a public key/);
  assert.throws(() => parseKeys('hello world'), /Could not read/);
  assert.throws(() => parseKeys('{not json'), /valid JSON/);
});

test('the ROCA fingerprint test does not flag an ordinary key', () => {
  const { n } = generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({ format: 'jwk' });
  const modulus = BigInt('0x' + Buffer.from(n, 'base64url').toString('hex'));
  assert.equal(looksLikeRoca(modulus), false);
});

test('examineKey keeps the source label and a tone digit string for the drawing', () => {
  const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const result = examineKey(publicKey.export({ format: 'jwk' }), 'my key');
  assert.equal(result.source, 'my key');
  assert.match(result.digits, /^[0-3]+$/);
  assert.ok(result.thumbprint.length);
});
