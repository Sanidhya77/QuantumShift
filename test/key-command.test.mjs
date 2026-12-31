import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../cli.mjs', import.meta.url));
const key = name => fileURLToPath(new URL('../examples/keys/' + name, import.meta.url));

// Run the CLI and optionally send text on standard input.
function check(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, 'check-key', ...args]);
    let stdout = '', stderr = '';
    child.stdout.on('data', d => stdout += d);
    child.stderr.on('data', d => stderr += d);
    child.on('error', reject);
    child.on('close', code => resolve({ code, stdout, stderr }));
    if (input !== undefined) child.stdin.end(input); else child.stdin.end();
  });
}

test('check-key on a broken key exits 2 and prints a forged token', async () => {
  const { code, stdout } = await check(['--key', key('weak-close-primes.jwks.json')]);
  assert.equal(code, 2);
  assert.match(stdout, /Broken/);
  assert.match(stdout, /forged admin login/);
  assert.match(stdout, /eyJ[\w-]+\.[\w-]+\.[\w-]+/);
});

test('check-key on a quantum-safe key exits 0', async () => {
  const { code, stdout } = await check(['--key', key('ml-dsa-44.jwk.json')]);
  assert.equal(code, 0);
  assert.match(stdout, /Quantum-safe/);
});

test('check-key on a strong classical key exits 0 and suggests the switch', async () => {
  const { code, stdout } = await check(['--key', key('strong-rsa.jwk.json')]);
  assert.equal(code, 0);
  assert.match(stdout, /ML-DSA-44/);
});

test('check-key --json is machine readable', async () => {
  const { stdout } = await check(['--key', key('short-1024.jwk.json'), '--json']);
  const result = JSON.parse(stdout);
  assert.equal(result.verdict, 'WEAK');
  assert.equal(result.keys[0].kind, 'RSA');
});

test('check-key reads standard input and refuses a private key', async () => {
  const { code, stderr } = await check(['--key', '-'], '-----BEGIN PRIVATE KEY-----\nMII\n-----END PRIVATE KEY-----\n');
  assert.equal(code, 1);
  assert.match(stderr, /private key/);
});

test('check-key reads a key from standard input', async () => {
  const { code, stdout } = await check(['--key', '-'], '{"kty":"AKP","alg":"ML-DSA-44","pub":"AAAA"}');
  assert.equal(code, 0);
  assert.match(stdout, /Quantum-safe/);
});

test('check-key without a key explains itself', async () => {
  const { code, stderr } = await check([]);
  assert.equal(code, 1);
  assert.match(stderr, /--key/);
});

