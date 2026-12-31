// node cli.mjs check-key --key public-key.pem
import { parseArgs } from 'node:util';
import { readFile } from 'node:fs/promises';
import { examine } from './examine.mjs';
import { program } from '../program.mjs';

export const usage = `Usage: ${program} check-key --key FILE [--json]

Attack-test a public key: a PEM public key, a JWK, or a JWKS key list. It says
whether a login signed with the key could be forged, and whether the key will
still be safe once quantum computers arrive.

It reads only a public key. It never asks for a private key, and it sends nothing.

  --key FILE   The file with the public key. Use - to read from standard input.
  --json       Print the result as JSON.

Try the bundled samples:
  ${program} check-key --key examples/keys/weak-close-primes.jwks.json
  ${program} check-key --key examples/keys/ml-dsa-44.jwk.json

Exit code 0: the key is sound for now. 2: the key is weak or broken. 1: the key could not be read.`;

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

const marks = { broken: 'BROKEN ', warn: 'WEAK   ', note: 'NOTE   ', ok: 'OK     ' };
const titles = { BROKEN: 'Broken', WEAK: 'Weak', CLASSICAL: 'Sound for now, not quantum-safe', QUANTUM_SAFE: 'Quantum-safe' };

export async function command(args) {
  let values;
  try { ({ values } = parseArgs({ args, options: { key: { type: 'string' }, json: { type: 'boolean', default: false }, help: { type: 'boolean', default: false } } })); }
  catch (error) { throw Error(error.message + '\n' + usage); }
  if (values.help) return console.log(usage);
  if (!values.key) throw Error('Add --key with a file that holds a public key.\n' + usage);
  const text = values.key === '-' ? await readStdin() : await readFile(values.key, 'utf8');

  let result;
  try { result = examine(text); }
  catch (error) { console.error(error.message); process.exitCode = 1; return; }

  if (values.json) { console.log(JSON.stringify(result, null, 2)); if (result.verdict === 'BROKEN' || result.verdict === 'WEAK') process.exitCode = 2; return; }

  for (const key of result.keys) {
    console.log('\n' + titles[key.verdict] + ' — ' + key.kind + ', ' + key.bits + ' bits (' + key.source + ')');
    for (const f of key.findings) console.log('  ' + marks[f.severity] + ' ' + f.title + '\n           ' + f.detail + (f.rule ? '  [' + f.rule + ']' : ''));
    if (key.forged) {
      console.log('\n  A forged admin login, signed with the private key recovered from this public key:');
      console.log('    ' + key.forged);
      console.log('  It verifies against the public key you gave. Paste it into jwt.io to see for yourself.');
    }
  }
  console.log('\nThis reads a public key only. A sound key here is not a security review of your whole system.');
  if (result.keys.some(k => k.quantum === 'classical' && k.verdict !== 'BROKEN' && k.verdict !== 'WEAK'))
    console.log('To remove the quantum risk, plan a switch to ML-DSA-44: ' + program + ' open, then Switch.');
  if (result.verdict === 'BROKEN' || result.verdict === 'WEAK') process.exitCode = 2;
}
