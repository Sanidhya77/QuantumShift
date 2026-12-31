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

A mistake in the switch can also lock out real users. The six checks and the switch plan cover that.

## QuantumShift itself

| Risk | What limits it |
|---|---|
| Used to attack someone else's site | Test logins go only to `localhost`, `127.0.0.1` or `[::1]`. The address is checked again before each request |
| Test keys reused in a real system | Keys are made for each run and stay in memory. Do not point a live app at them |
| Logins or secrets in a report | Reports hold no login and no private key. Address parts that look private are hidden |
| Another web page uses the local site | Requests must come from the printed address |
| `--start` runs a command | It runs only what you type, with your own rights |

## Not covered

- Theft of a login from the browser, of a private key from the server, or of a session.
- Withdrawn logins, replay, roles and rights, and denial of service.
- Attacks on the ML-DSA mathematics or on its implementation, such as timing.
- Pages other than the one tested. A pass is evidence about one page of one test copy. It is not a security audit.
- No outside security expert has reviewed QuantumShift.
