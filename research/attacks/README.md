# Do the forged logins find a fault that was real?

Tested 31 December 2026 with Claude, not Codex · Ubuntu, Node.js 24.13.0

**Yes, for one known case.** [CVE-2015-9235](https://osv.dev/vulnerability/CVE-2015-9235) let an attacker sign logins with the public key in `jsonwebtoken` 4.2.1 and older. The attacks found it in 4.1.0. The six switch checks alone all passed there.

| jsonwebtoken | Public key given as | Six checks | Forged logins that got in |
|---|---|---|---|
| 4.1.0 | PEM | All passed | **Public key used as a password**, not valid yet |
| 4.1.0 | Older RSA PEM | All passed | **Public key used as a password**, not valid yet |
| 4.2.1 | PEM | All passed | Not valid yet |
| 4.2.1 | Older RSA PEM | Not testable, it refused normal RSA logins | |
| 4.2.2 | PEM, and older RSA PEM | All passed | Not valid yet |
| 9.0.3 | PEM, and older RSA PEM | All passed | None |

"Not valid yet" means that these releases ignore the start time (`nbf`). That is a missing check and not part of the CVE.

## Repeat it

```sh
for v in 4.1.0 4.2.1 4.2.2 9.0.3; do npm install --prefix tmp/attacks/$v --ignore-scripts jsonwebtoken@$v; done
node research/attacks/run.mjs tmp/attacks > research/attacks/results.json
```

Keep port 3000 free. The old releases are unsafe, so keep them in that folder. The numbers are in [results.json](results.json).

## Limits

- One library, one small app and one known fault. This does not measure how many faults the attacks would miss.
- The app names no allowed algorithms, which is how the fault shows. An app that names them was not tested.
- The first version of the attack missed the older PEM form. Reading the old releases showed the gap, and it was added before this run.
