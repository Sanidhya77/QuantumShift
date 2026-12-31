# Milestone 25 · Forged logins

31 December 2026 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.13.0

**The app check said Ready for two unsafe apps. One accepted logins with no signature, the other checked neither audience nor issuer. `--attacks` now sends eight kinds of forged login and finds both.**

## Why

The owner asked for a thorough check of what would make the project stronger as cyber security work. The six checks held one signature test and one expiry test, so an app could pass and still be easy to fool.

## What changed

- [`src/check/attacks.mjs`](../src/check/attacks.mjs) makes the forged logins. Each breaks one rule. In both mode, ML-DSA-44 logins are tried too.
- A good login is sent before and after. If it stops working, refusals become not proven.
- An app that opens an address named inside a login fails, even if it refuses the login.
- The command has `--attacks`, the local site has a choice under More settings, and the report lists each attack with its rule and fix. Without the choice, results are as before.
- The [easy-to-fool sample](../examples/apps/easy-to-fool.mjs) passes the six checks and falls for seven attacks.
- The [threat model](../THREAT-MODEL.md) names the attackers and what is left out.

## Tried on a real fault

The attacks found CVE-2015-9235 in `jsonwebtoken` 4.1.0 and nothing in 9.0.3. [Results and limits](../research/attacks/README.md)

## Mistake found on the way

The report page stopped with an error when a forged login failed but all six checks passed. A look at the page in a browser showed it, and a browser flow now covers it.

## Limits

- The attacks are off unless chosen, so a plain Ready still covers only the six checks.
- The hosted demo does not offer them.
- Docker with `--attacks` and Windows were not tested.
