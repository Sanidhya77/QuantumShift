# QuantumShift build brief: the site and "Check my app"

Written 23 December 2026 for Codex. The owner approved the design on 23 December. Read this file, then `AGENTS.md`, `README.md` and `challenge/EVIDENCE.md`, before changing anything.

> **Built on 23 December 2026 with Claude.** These parts differ from the brief below, and the code is right where they disagree.
>
> - **A fetch is not proof.** The brief starts checks 2 to 6 once the app has fetched the new list. A test showed three false passes. The new list now also holds a spare RSA key. The run continues when the app accepts a login signed with it, or stops accepting the first RSA key. So the list grows from one key to three.
> - **A sixth sample app**, `keeps-old.mjs`, fetches the new list, fails to read it and keeps the old one. It gives Not proven, or Not ready if it restarts during the wait.
> - **400 and 422 also count as refused**, because some apps answer a bad login that way.
> - **The Check page plays events slower than they happen**, so people can follow them. The log shows the real times, and nothing appears before it happened.
> - **The Switch times go up to 24 hours for a cache and 7 days for a login.**
> - **"Test this plan" is built, but not with `src/retirement.mjs`.** It has its own small engine that uses the times from the page and also tests two wrong plans. See [Milestone 14](../challenge/MILESTONE-14.md).
> - **Home has a different order.** It opens with a real lockout as a scrolling story, then the RSA risk, the dates, how it works, who needs it and safety. See [Milestone 12](../challenge/MILESTONE-12.md).
> - **Home now opens with a full-screen 3D scene** made of two real test keys, and uses full screens of violet and cream squares. See [Milestone 13](../challenge/MILESTONE-13.md).

## The goal

A small team runs `npm start`, points a **test copy** of its own app at QuantumShift, presses one button, and learns in plain words whether adding a quantum-safe login key would lock people out, what to fix, and when it is safe to remove RSA.

It is done when all of this is true:

1. `npm ci --ignore-scripts` then `npm start` prints one local address and opens nothing by itself.
2. The Check screen tests a real app on this computer, in any language, through HTTP only.
3. The five sample apps below give exactly the results in the table below.
4. The Fix screen shows the last real result. The Switch screen calculates a plan from the owner's two times.
5. Every button does something. Remove or hide any control that is not built yet.
6. All existing tests still pass, and each step has its own commit and evidence entry.

## Rules

- Keep the current dashboard, CLI, MCP tools and their tests working. The new site is a separate server and a separate folder.
- Test only apps on this computer. Accept `http` or `https` with the host `localhost`, `127.0.0.1` or `[::1]`, and connect only to a loopback address. Never follow a redirect.
- Private keys and signed tokens stay in memory. Never write them to a file, log, report, error message, screenshot or commit. The log may show algorithm, key name, size, status and time.
- Never store or show the body of the app's answers.
- No new runtime dependency without asking the owner. `jose`, `zod` and Node 24.13 are enough.
- Write the failing test first for every rule in "How a result is decided".
- Do not say "secure", "production-safe" or "quantum-proof" about a result. A pass covers the logins it tested.
- Commit after each step, only when its tests pass. Do not push.

## Files to add

| File | Job |
|---|---|
| `src/check/issuer.mjs` | Local key list and login maker on `127.0.0.1:4310` |
| `src/check/run.mjs` | Runs the checks and yields events |
| `src/check/decide.mjs` | Pure functions: answers in, results and verdict out |
| `src/check/target.mjs` | Validates the app address and sends requests |
| `src/site.mjs` | The new local server. Reuse the header, Host, Origin and body-limit checks from `src/dashboard.mjs` by moving them to a shared file |
| `site/` | `index.html`, `style.css`, page modules, motion modules, self-hosted fonts |
| `examples/apps/*.mjs` | The five sample apps |
| `test/check-*.test.mjs` | Tests for all of the above |

Add `"start": "node src/site.mjs"` and a CLI command `node cli.mjs check-app --url URL [--accept both|rsa] [--json]`. Exit codes: 0 ready, 2 not ready or not proven, 1 the check could not run.

## The local issuer

- `GET /keys` returns the key list. `GET /.well-known/openid-configuration` and `GET /.well-known/jwks.json` return the matching discovery document and the same list, because many libraries look there.
- Count every fetch of the list and remember which version of the list it returned. The decisions below depend on this.
- RSA key: RS256, 2,048 bits. New key: ML-DSA-44, JWK `kty` `AKP`, as in [RFC 9964](https://datatracker.ietf.org/doc/rfc9964/).
- Use new key names for every run, such as `rsa-7f3a` and `pq-7f3a`. Reusing a name for different key material breaks apps that remember keys. `src/key-identity.mjs` already shows this. The page can label them "RSA key" and "Quantum-safe key".
- Fixed port 4310, so the owner's settings stay valid. If it is taken, say so and accept `--issuer-port`.
- Each login has `iss`, `aud`, `sub`, `iat`, `exp`. Let the owner set the audience and add extra claims as JSON up to 2 KB, because real apps need roles or emails. Extra claims cannot replace the five standard ones.

## The run

**Before the six checks**

| Step | Good | Otherwise |
|---|---|---|
| App found | Any HTTP answer | "No app answered at this address." Stop. |
| Login needed | A request with no login is refused | "This page answers without a login. Choose one that needs a login." Stop. |
| Keys loaded | An RSA login is accepted and the issuer saw a fetch of the list | Explain which half failed. Stop. |

**The six checks, in this order**

| # | Login | Key list | Expected |
|---|---|---|---|
| 1 | RSA login | RSA only | Accepted |
| 2 | RSA login | RSA and quantum-safe | Accepted |
| 3 | Quantum-safe login | Both | Accepted, or refused if the owner chose "Not yet" |
| 4 | RSA login padded to the size of a quantum-safe login | Both | Same answer as check 2 |
| 5 | RSA login that expired 10 minutes ago | Both | Refused |
| 6 | Same key name, signed by a different RSA key | Both | Refused |

### The app must really have read the new list

This is the easiest way to give a false pass. Measured on 23 December with `jose` 6.2.15 and its default settings: after the second key was published, an RSA login was still accepted, but the app had **not** fetched the new list. A quantum-safe login sent straight away was refused. The same login sent 31 seconds later made the app fetch the list, and it was accepted.

So after publishing both keys:

1. Send one quantum-safe login as a probe, because an unknown key name makes many libraries fetch again.
2. If the issuer has not seen a fetch of the new list, show "Waiting for your app to read the new key list" and "Restart your test copy to continue at once". Send the probe again every 5 seconds, for up to 90 seconds.
3. Start checks 2 to 6 only after that fetch. If it never comes, mark all five **Not proven** and say why.

## How a result is decided

- **Accepted**: any 2xx. **Refused**: 401, 403, or a 3xx to a login page. **Too large**: 431, 413, 494, or a 400 or closed connection that happens only with the padded login. **Anything else**, including 5xx and timeouts, is "unexpected" and fails that check with the status shown.
- Checks 1 to 3 pass when the answer matches the expected column.
- Check 4 passes when its answer equals the answer to check 2. It fails when it is too large.
- A refusal proves something only if a good login still works. So checks 5 and 6, and check 3 in "Not yet" mode, are **Not proven** whenever check 2 did not pass.
- Verdict: any failed check gives **Not ready**. No failure but something not proven gives **Not proven**. Otherwise **Ready**.

## Five sample apps

A throwaway trial of this method on 23 December (Node 24.24, `jose` 6.2.15, no list caching) gave these answers. The numbers are HTTP statuses in "accept both" mode. Reproduce them as tests.

| Sample app | 1 | 2 | 3 | 4 | 5 | 6 | Verdict |
|---|---|---|---|---|---|---|---|
| `both.mjs`: reads both keys | 200 | 200 | 200 | 200 | 401 | 401 | Ready |
| `rsa-only.mjs`: skips keys it does not know | 200 | 200 | 401 | 200 | 401 | 401 | Not ready. Ready in "Not yet" mode |
| `strict.mjs`: rejects the whole list on an unknown key type | 200 | 401 | 401 | 401 | 401 | 401 | Not ready. 2 passed, 2 failed, 2 not proven |
| `small-headers.mjs`: reads both keys, 3,000-byte header limit | 200 | 200 | 431 | 431 | 401 | 401 | Not ready |
| `careless.mjs`: checks nothing except that a login is present | 200 | 200 | 200 | 200 | 200 | 200 | Not ready. Checks 5 and 6 failed |

`strict.mjs` is the sample shown in the design. Also add `cached.mjs` with the default `jose` settings, to test the waiting step.

## What the Fix screen says

Choose the text by the first failed check. Keep "Likely cause" as a likely cause, because HTTP answers cannot prove what happened inside the app.

| Pattern | Likely cause | Fix this first |
|---|---|---|
| 2 fails | The login library rejects the whole list when it finds a key type it does not know. The key-list standard says it should skip such keys ([RFC 7517, section 5](https://www.rfc-editor.org/rfc/rfc7517#section-5)) | Update the library, or use one that skips unknown keys. Restart. Run again |
| 2 passes, 3 refused, "accept both" | The app does not allow ML-DSA-44 yet | Turn it on in the app's list of allowed algorithms, if its library supports it |
| 4 too large | A server or proxy limit on header size | Raise the limit, or keep the login on the server and send a short session ID |
| 5 accepted | The app does not check the expiry time | Turn on expiry checks. This is a problem today, not only for the switch |
| 6 accepted | The app does not check signatures | Turn on signature checks before anything else. This is urgent |

If check 6 fails, show it first, above every other failure.

"Save report" downloads one HTML file with no scripts, plus JSON. Neither contains a login or a private key.

## The Switch plan

Inputs, in minutes: `cache` (longest time any app or proxy keeps the key list) and `life` (how long a login lasts).

- Add the new key at `0`.
- Sign with it at `cache`.
- Remove the RSA key at `cache + life`.
- A fake RSA login stops working everywhere at `cache + life + cache`, because apps can still remember the old key.

"Test this plan" may reuse `src/retirement.mjs`. If it is not finished, do not show the button. "Save plan" downloads the steps as Markdown.

## The design

The pictures in `design/screens/` are the target. They do not show the "waiting for your app to read the new key list" state or the setup problems, so design those in the same style. Exact words, sizes and colours are in `design/source/`. Those files use a template format from the design tool, so copy the content and measurements, not the template code.

- **Colours have meaning.** Cream `#e9dfc8` is RSA. Violet `#93a4ff` is quantum-safe. Green `#62d6a9`, red `#ff8273` and amber `#f2bd62` are only for results, always with an icon and a word. Ground `#0b0e13`, panel `#12161e`, line `#2a3240`, text `#eef1f6`, quiet text `#a7b1c2`.
- **Type.** Archivo (wide, 600) for headings, Archivo for text, JetBrains Mono for keys, addresses and logs. Host the font files locally and keep their licences.
- **Security policy.** The server blocks inline styles and scripts. Put styles in `style.css`. For changing values, set `element.style` or a CSS variable from the module.
- **Safe text.** Put the app name, address and every value from a request on the page with `textContent`.
- No padlocks, shields, glitch text or stock pictures.

**Motion.** `design/motion/` has plain JavaScript with no dependencies. It was written for the design, and may be reused or rewritten.

| File | What it draws |
|---|---|
| `fx.js` | Moving point field, 3D key blocks, reveal on scroll |
| `wipe.js` | The squares that cover a page change |
| `attack.js` | The "What if RSA is broken?" scene |
| `scan.js` | The signature being read, one square for each byte |

Motion must show something true. The scanner, log and login lines follow real events from the run, never a timer. With "reduce motion" on, show the finished picture and no movement. Stop drawing when a canvas is off screen. All of it must work with a keyboard, at 390 px wide, and at 200% zoom.

## Facts on the Home page

Checked on 23 December 2026. This news moves quickly, so check every line again on the day of release and update the date shown.

| Statement | Source |
|---|---|
| Nobody has publicly broken RSA-2048. RSA-896 was factored on 19 September with help from Claude, and its author says this does not affect 2,048-bit keys | [Author's post](https://saweis.net/posts/rsa-896.html) |
| The NSA said on 2 December that AI companies had disclosed discoveries affecting some cryptography in use. It did not name it, and advised moving now | [NSA](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/) |
| NIST said on 3 December that it remains confident in its post-quantum standards, and that a revised, more aggressive timeline is coming | [NIST](https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security) |
| RSA with 112-bit strength, which includes RSA-2048, is deprecated after 2030 and disallowed after 2035 | [NIST IR 8547](https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8547.pdf) |

Do not write that AI has broken RSA-2048. Do not name a date when it will break.

## Steps

Give Codex one step at a time. Each step ends with passing tests, one commit and one row in `challenge/EVIDENCE.md`.

Before each step, write down the model and effort that Codex shows. The challenge gives 20 points for this, and earlier rows say "unknown". The suggested effort is a starting point. Write down why, if you change it.

### Step 0. Catch up the evidence (24 December, light effort)

> Read AGENTS.md, design/BUILD_BRIEF.md and challenge/EVIDENCE.md. Commit 74b7ada has no milestone note. Write challenge/MILESTONE-10.md from the commit, its results file and its tests only, and mark anything you cannot confirm as unknown. Run npm test and report the result. Check whether the 93-second figure in README.md still matches the current code, and correct it only if a test run shows a different value. Add a row to EVIDENCE.md that says the site design in design/ was made with Claude, not Codex.

### Step 1. The engine and sample apps (24 to 27 December, high effort)

> Follow design/BUILD_BRIEF.md. Build only the local issuer, the target checks, the run, the decisions and the sample apps. No web pages yet. Write tests first from "How a result is decided" and "Five sample apps". Include tests for: an address that is not on this computer, a redirect, an app that never reads the new key list, a key name reused between runs, and proof that no token or private key appears in any event. Run npm test and show me the results table for all sample apps.

### Step 2. The command line (28 December, medium effort)

> Add node cli.mjs check-app as described in design/BUILD_BRIEF.md, with --json and the three exit codes. Add tests for each exit code. Update README.md with a quick start that uses examples/apps/strict.mjs, and run that quick start from a fresh copy.

### Step 3. The server and Check screen (29 to 31 December, high effort)

> Build src/site.mjs and the Check screen from design/screens/check.jpg. Stream real run events to the page. Include these states: not started, waiting for the app to read the new list, running, stopped, finished, and each setup problem. The live log and signature scanner must follow real events. Compare your page with the picture at 1280 px and 390 px and list any differences. Check keyboard use and reduced motion.

### Step 4. The Fix screen and report (1 to 2 January, medium effort)

> Build the Fix screen from design/screens/fix.jpg using the last real result. Use the table in "What the Fix screen says". Test all five patterns and the ready result. Add Save report, and test that the saved files contain no login or private key.

### Step 5. Home, Switch and page changes (3 to 4 January, medium effort)

> Build Home and Switch from the pictures in design/screens. Use the Switch formulas in the brief and test them at the shortest and longest values. Add the page change and the "What if RSA is broken?" scene. Hide any button that is not finished.

### Step 6. Try to break it, then release (5 to 9 January, high effort)

> Review everything added since step 1 as a hostile reviewer. Look for false passes first, then leaks of tokens, requests that leave this computer, and unsafe text on the page. Fix what you confirm, with a test for each. Then test one app that is not ours, in a language other than JavaScript. Run the full tests on Windows and in CI, check every fact on Home again, and list what is still unproven.

## If time runs short

Keep steps 0 to 4. Then cut in this order: Switch playback, the RSA scene, the 3D blocks, the page change. Never cut the waiting step, the "Not proven" result or the sample apps.

## Later, not now

- Apps that sign with elliptic curves (ES256). This may matter soon. [Press reports on 7 and 8 December](https://decrypt.co/384794/anthropic-openai-found-flaw-in-weaker-version-of-elliptic-curve-cryptography-report) say AI models found a weakness in a weaker version of elliptic-curve cryptography. Which curves are affected is not public.
- Logins carried in a cookie. Browsers limit a cookie to about 4,096 bytes, and a small quantum-safe login in the trial was already 3,424 characters.
