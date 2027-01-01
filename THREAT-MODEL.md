# Threat model

What QuantumShift protects, who it protects against, and what it leaves out. Written 31 December 2026.

## The app under test

An API that accepts signed logins (JWT) and reads the public keys from a key list (JWKS). During a move to quantum-safe keys it trusts two kinds of key at once.

| Attacker | Can do | Tested by |
|---|---|---|
| Anyone on the network | Read the public key list and send any login | No signature, public key as a password, own key, other key list, fake login |
| A signed-in user | Change their own login or keep an old one | Changed after signing, expired login |
| Another app that trusts the same login server | Reuse a login it was given | Made for another app |
| Another login service | Sign logins with its own name | From another issuer. This test signs with the trusted key, so it covers only the name check |
| Someone with a future quantum computer | Work out an RSA private key from the public one | No attack test. While the app accepts RSA logins, a quantum-safe key beside it does not stop this attacker. Finish the switch and remove RSA |

A mistake in the switch can also lock out real users. The six checks and the switch plan cover that. `--unknown-keys` covers the same lockout for a later kind of key that does not exist yet.

## The signing key itself

The app check assumes the signing key is sound. `check-key` tests that assumption from the public key alone.

| Attacker | Can do | Tested by |
|---|---|---|
| Anyone with the public key | Factor a key made with close primes or a tiny factor, recover the private key and sign logins as any user | Fermat and trial-division factoring. When it succeeds, a forged admin login is produced and shown to verify |
| Anyone with the public key | Factor a key made by the flawed Infineon library (CVE-2017-15361) | The ROCA fingerprint is flagged. The full factoring is not run |
| Anyone | Sign logins with a short key, or with a copied example key whose private key is public | RSA below 2,048 bits is flagged; a key is matched against known example keys |
| Someone with a future quantum computer | Forge logins signed with any RSA, EC or Ed25519 key | Noted on every classical key, with a recommendation to move to ML-DSA-44 |

A public key only is read. The tool refuses anything that looks like a private key, runs nothing from the key, and makes no outside request. On the local site the pasted key reaches the server on this computer only; the hosted demo does not offer the key attack.

## QuantumShift itself

| Risk | What limits it |
|---|---|
| Used to attack someone else's site | Test logins go only to `localhost`, `127.0.0.1` or `[::1]`. The address is checked again before each request |
| Test keys reused in a real system | Keys are made for each run and stay in memory. Do not point a live app at them |
| Logins or secrets in a report | Reports hold no login and no private key. Address parts that look private are hidden |
| Another web page uses the local site | Requests must come from the printed address |
| `--start` runs a command | It runs only what you type, with your own rights |
| A pasted key sent elsewhere | `check-key` reads a public key in memory on this computer and makes no outside request. A private key is refused |

## Not covered

- Theft of a login from the browser, of a private key from the server, or of a session.
- Withdrawn logins, replay, roles and rights, and denial of service.
- Attacks on the ML-DSA mathematics or on its implementation, such as timing.
- Pages other than the one tested. A pass is evidence about one page of one test copy. It is not a security audit.
- No outside security expert has reviewed QuantumShift.
