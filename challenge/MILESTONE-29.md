# Milestone 29 · The live demo shows the attacks

1 January 2027 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.13.0

**The hosted demo can now attack a key and run forged logins, which before worked only in the downloaded edition. Home also states the 27-library forged-login result.** On a separate branch; nothing pushed or deployed.

## Why

A review of the site found that its most striking feature, Attack a key, was a dead end online: the page showed a paste box but told visitors to download the app, and the sample buttons were local-only. The forged-login checks and the 27-library attack study did not appear online at all.

## What changed

- [`hosting/functions/demo.mjs`](../hosting/functions/demo.mjs) gains an `/api/examine-key` route that attacks a **built-in sample key only** (weak RSA or ML-DSA-44); a visitor's own key is never sent to the server. It also adds an `Old login service` sample that runs the eight forged logins after the six checks.
- [`site/key.mjs`](../site/key.mjs), [`site/store.mjs`](../site/store.mjs): on the hosted demo the sample buttons now attack the built-in key through the server and show the cracked block and the forged admin login. The paste box stays disabled, with a note that an own key needs the local edition. [`hosting/build.mjs`](../hosting/build.mjs) rewrites the hero line to match.
- [`hosting/panel.html`](../hosting/panel.html), [`site/check.mjs`](../site/check.mjs): a fourth hosted sample runs the forged logins, and the report shows the eight attack rows (7 of 8 get in).
- [`site/index.html`](../site/index.html): a line under the library section states the forged-login study — 4,652 forged logins, no library accepted a forged signature, the misses were skipped claim checks.

## Also fixed

- The downloadable local-edition ZIP did not start: `src/site.mjs` imports the key check, but `src/key/` and the two sample keys were left out of the ZIP, so `npm start` failed with `ERR_MODULE_NOT_FOUND`. [`hosting/build.mjs`](../hosting/build.mjs) now includes them, and [`test/hosted-build.test.mjs`](../test/hosted-build.test.mjs) walks the server's imports to keep every needed file in the ZIP.

## Tests

204 unit tests pass on Linux, Node 24.13.0 (`node --test test/*.test.mjs`), including new hosted-demo cases for the sample key attack, the refusal of an own key or unknown sample id, and the forged-login sample. A real-browser pass of the built hosted bundle confirmed the key attack, the forged-login report and no console errors at desktop and phone width.

## Limits

- The hosted key attack runs only the two bundled sample keys, by design; own keys stay on the visitor's computer in the local edition.
- Not pushed, merged or deployed. The live demo still lacks all of this until the branch is merged and redeployed, which is the owner's call.
- The 27-library result is stated as text from the December study, not recomputed in the browser.
