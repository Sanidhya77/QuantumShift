# Milestone 26 · Attack-test your own key

31 December 2026 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.13.0

**The library scan and the app check both look at code. Neither looks at the key that actually signs the logins. `check-key` and a new web screen take a public key, try to break it, and say whether it is quantum-safe — reading only the public key, and sending nothing.**

## Why

QuantumShift could tell a team that their library was fine and their app held, and still miss that the signing key itself was weak: too short, made with bad primes, carrying the ROCA fingerprint, or a copied example whose private key is public. A login signed with such a key can be forged today, quantum computers aside. The owner asked for a way for people to check their own key and see how it could be broken.

## What changed

- [`src/key/factor.mjs`](../src/key/factor.mjs) is the attacker's toolkit: integer square roots, modular inverse, Fermat factoring for close primes, trial division for a tiny factor, the ROCA fingerprint test (CVE-2017-15361), and forging — it rebuilds the private key from recovered primes and signs a login that then verifies against the public key.
- [`src/key/examine.mjs`](../src/key/examine.mjs) reads a PEM, JWK or JWKS key list, refuses a private key, and lists what is wrong: short or sub-2048 RSA, close primes, a tiny factor, the ROCA fingerprint, a well-known example key ([`src/key/known.mjs`](../src/key/known.mjs)), and for classical RSA, EC and Ed25519 keys that they are not quantum-safe. ML-DSA keys pass.
- `check-key` on the command line ([`src/key/command.mjs`](../src/key/command.mjs)) and an **Attack a key** screen on the local site ([`site/key.mjs`](../site/key.mjs)). When a key is broken, both show a forged admin login and a link to open it in jwt.io.
- Sample keys in [`examples/keys`](../examples/keys): a weak RSA key with close primes, a 1,024-bit key, a strong 3,072-bit key, an Ed25519 key and an ML-DSA-44 key.
- The [threat model](../THREAT-MODEL.md) now covers the key attacker and what a key check cannot find.

## What it proves, and what it does not

When a key is broken, QuantumShift does not just say so: it recovers the private key and signs a working admin login with it, which the reader can paste into jwt.io and watch the public key accept. A sound result covers only the key. It is not a review of the whole system, and it cannot see how the app uses the key.

## How the key never leaves the computer

The web screen posts the pasted key to the local server on this computer only, from the printed address, and the server reads it in memory. The hosted demo has no such server, so the screen there offers the local edition instead. The tool asks for a public key, refuses anything that looks like a private key, runs nothing from the key and makes no outside request.

## Limits

- Fermat only finds primes that are close together; a well-made key is not factored, and the tool never claims a key is safe because it could not break it.
- The ROCA fingerprint is flagged, not exploited; the full factoring is not run.
- ML-DSA public bytes are read as given and not verified against a signature.
- The hosted demo does not offer the key attack.
- Windows was not tested.
