# QuantumShift

[Try the live demo](https://quantumshift.netlify.app/#/check) · [Download the local web edition](https://quantumshift.netlify.app/quantumshift-local.zip)

Run the six checks on **Report service**, open its report, then select **Test the updated sample**. The hosted backend runs disposable sample apps. To check your own app, extract the ZIP and follow `START-HERE.txt`. The full CLI, MCP server and research are in this repository.

[![Tests](https://github.com/Sanidhya77/QuantumShift/actions/workflows/verification.yml/badge.svg)](https://github.com/Sanidhya77/QuantumShift/actions/workflows/verification.yml)

**Add post-quantum login keys to your app without locking people out.** QuantumShift tests a copy of your own app on your computer, says what would break and what to change, and plans the switch of your JWT signing keys (JWKS) from RSA, ES256 or EdDSA to quantum-safe ML-DSA-44.

![A scene from the site: a quantum-safe key joined the key list, the app now trusts no key, and people who log in are turned away.](challenge/site-story.jpg)

The **Docs** page on the site shows the cryptography QuantumShift uses, the papers behind it and the future plan. Start the site with `npm start` and open `#/docs`.

## Is your project at risk?

The scan reads package files and reports versions that refused an existing login when a quantum-safe key joined the key list. It runs no project code. With Node.js 24.13.0 or newer and a full checkout of QuantumShift, you can scan offline before installing dependencies. From the QuantumShift folder, replace the quoted path with your project's folder.

```sh
node cli.mjs scan "../my project"
```

Alternatively, run the following in your project folder. This downloads the GitHub version, which may differ from a local checkout.

```sh
npx github:Sanidhya77/QuantumShift scan
```

Example for a project with `PyJWT==2.4.0` in `requirements.txt`

```
  Breaks   pyjwt 2.4.0  in requirements.txt
           Refuses every login when the new key joins the list. Update it to 2.5.0 or newer.
```

It knows 27 libraries in JavaScript, Python, Go, Java, Ruby, PHP, C# and Rust, from [tests of 137 releases and 54 library versions](research/libraries/README.md). Exit 2 means a known failure in at least one key order. Exit 1 means the scan could not run, found no package file or could not read one. A known failure still gives exit 2. Exit 0 means every package file it found was read without a known failure, including when no library matched. Test the app to check actual login behavior. The Home page can read the same files.

## Run it on every pull request

Copy [the GitHub Actions example](examples/github-actions/quantumshift.yml) to `.github/workflows/quantumshift.yml` in your project. It installs the pinned scanner separately and reads the proposed package files without running your app. The job prints library names and results. Run the local scan for file paths and upgrade advice.

The job passes on exit **0** (no known break, including zero matches) and fails on **1** (the scan could not run, found no package file or could not read one) or **2** (a library breaks in at least one key order).

To block merges, make **QuantumShift library scan** a [required status check](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches#require-status-checks-before-merging). The example pins the scanner to one full commit SHA. To use a newer scanner, review it and change `ref`.

## Check your own app

Use Node.js 24.13.0 or newer. Install dependencies once from the QuantumShift folder, then start the local web app. The downloadable ZIP supports the web app. Use a full repository checkout for the terminal commands below.

```sh
npm ci --ignore-scripts
npm start
```

Open the printed address. Scroll down to see a real lockout, then press **Break a sample app yourself** to cause it. Or press **Check my app**, then **Try a sample app** to see a failure, its report and the fixed version. Neither needs any setup.

![The report for a sample app. Two logins passed, two failed and two are not proven, because the app stops every login when the quantum-safe key joins the list.](challenge/site-fix.jpg)

To check an app of your own:

1. Point a **test copy** at the three settings on the Check screen: the key address, the issuer and the audience. Restart it. Never use your live app.
2. Enter the address of a page that only works after sign-in, such as `http://localhost:3000/api/me`.
3. Say if the app should accept quantum-safe logins yet, and press **Run 6 checks**.

QuantumShift publishes throwaway public keys on `127.0.0.1:4310`, and on Docker's own network if there is one. Its six checks cover normal logins before and after the change, a quantum-safe login, a large login, expiry and signature verification. When the new signer passes in both mode, the last two checks exercise each signer. JSON includes the individual attempts. If your app still remembers the old key list, the run waits up to 90 seconds. Restart the test copy then, and it continues at once.

### Try the terminal check

Stop `npm start` with Ctrl+C first to free port 4310. Run `npm ci --ignore-scripts` if you skipped the web setup. From the checkout root, try the following commands one at a time. Leave port 3000 free. QuantumShift starts the app, restarts it after the key change and stops it at the end.

```sh
node cli.mjs check-app --url http://127.0.0.1:3000/api/me --start "node examples/apps/strict.mjs"
```

Expect **Not ready** and exit 2. The strict app rejects an existing RSA login after the new key appears. Now compare the updated sample. Expect **Ready** and exit 0.

```sh
node cli.mjs check-app --url http://127.0.0.1:3000/api/me --start "node examples/apps/both.mjs"
```

For an already running test copy, omit `--start` and apply the settings printed by the command. With `--start`, QuantumShift provides `JWKS_URL`, `JWKS_URI`, `ISSUER` and `AUDIENCE`. If your app expects other names, add `--env` and quote each assignment in PowerShell. This example assumes a sibling folder named `my-app` with its own npm `dev` script. Replace it with your actual startup command.

```sh
node cli.mjs check-app --url http://localhost:3000/api/me --start "npm --prefix ../my-app run dev" --env "OIDC_KEYS={keys}" --env "OIDC_ISSUER={issuer}"
```

| If your app | Add |
|---|---|
| Signs logins with ES256, ES384, EdDSA, PS256, RS384 or RS512 today | `--alg ES256` |
| Reads the login from a cookie | `--cookie session` |
| Reads it from another header | `--header X-Access-Token` |
| Keeps logins in a cookie, and yours are shorter or longer than usual | `--cookie session --login-length 800` |
| Looks the user up, or needs a role | `--subject test-user --claims '{"role":"admin"}'` |
| Runs in Docker | `--container` |
| Runs several processes | `--processes 4` |
| Runs in the background | `--stop "docker compose down"`, together with `--start` |

The site has the same choices under **More settings**, except for starting your app. `node cli.mjs check-app --help` lists everything.

### Try to fool your app

An app can be ready for the new key and still let an attacker in. Add `--attacks` to send eight kinds of forged login after the six checks. A safe app refuses every one. The web app has the same choice under **More settings**.

```sh
node cli.mjs check-app --attacks --url http://127.0.0.1:3000/api/me --start "node examples/apps/easy-to-fool.mjs"
```

Expect **Not ready** and exit 2. This sample passes all six checks and falls for seven of the eight attacks.

| Forged login | Rule it breaks |
|---|---|
| No signature | [RFC 8725, 3.2](https://www.rfc-editor.org/rfc/rfc8725#section-3.2) |
| Changed after signing | [RFC 8725, 3.3](https://www.rfc-editor.org/rfc/rfc8725#section-3.3) |
| The public RSA or ML-DSA key used as an HS256 password | [RFC 8725, 3.1](https://www.rfc-editor.org/rfc/rfc8725#section-3.1) |
| Brings its own key, or points to another key list | [RFC 8725, 3.10](https://www.rfc-editor.org/rfc/rfc8725#section-3.10) |
| Made for another app | [RFC 8725, 3.9](https://www.rfc-editor.org/rfc/rfc8725#section-3.9) |
| From another issuer | [RFC 8725, 3.8](https://www.rfc-editor.org/rfc/rfc8725#section-3.8) |
| Not valid yet | [RFC 7519, 4.1.5](https://www.rfc-editor.org/rfc/rfc7519#section-4.1.5) |

A good login is sent before and after the attacks. If the app stops accepting it, the refusals count as not proven. The attacks go only to an address on your own computer, with throwaway keys. They found a [known fault in an old release of a real library](research/attacks/README.md). The [threat model](THREAT-MODEL.md) says what they cannot find.

### Add keys that nobody knows

An app can be ready for ML-DSA and still lock everyone out when the next new kind of key arrives. Add `--unknown-keys` to put three made-up keys in the list: a key type, a quantum-safe algorithm and an elliptic curve that do not exist. [RFC 7517, section 5](https://www.rfc-editor.org/rfc/rfc7517#section-5) says an app should skip them. The web app has the same choice under **More settings**.

```sh
node cli.mjs check-app --unknown-keys --url http://127.0.0.1:3000/api/me --start "node examples/apps/only-known.mjs"
```

Expect **Not ready** and exit 2. This sample passes all six checks and then refuses a normal login for each made-up key. The same check finds a [fault in a current Python library](research/unknown-keys/README.md).

All three go in together first. Only if that fails does QuantumShift try each one alone, after confirming that logins work again with a normal list.

### Use a stronger quantum-safe key

The new key is ML-DSA-44 unless you choose another with `--new-alg`. Your app must allow the same name.

```sh
node cli.mjs check-app --new-alg ML-DSA-65 --env "ALGORITHMS=RS256,ML-DSA-65" --url http://127.0.0.1:3000/api/me --start "node examples/apps/both.mjs"
```

| Key | Signature | In a login | Fits in one cookie (4,096 bytes) |
|---|---:|---:|---|
| ML-DSA-44 | 2,420 bytes | 3,227 characters | Only if the login is small |
| ML-DSA-65 | 3,309 bytes | 4,412 characters | Never |
| ML-DSA-87 | 4,627 bytes | 6,170 characters | Never |

### Try Docker Desktop on Windows

Use PowerShell in the full checkout after `npm ci --ignore-scripts`. Start Docker Desktop in Linux container mode. Run `docker version` and check that the Server section appears. If the Linux engine pipe is missing, start Docker Desktop and wait for it to finish starting. Stop the local web app and leave ports 4310 and 33021 free.

Pull the image first so the download does not count against the app startup timeout. Copy the whole block into one PowerShell session.

```powershell
docker pull node:24.13.0-alpine
$name = 'qs21-' + [guid]::NewGuid().ToString('N').Substring(0,10)
$start = "docker run -d --name $name -p 127.0.0.1:33021:3000 -e HOST=0.0.0.0 -e JWKS_URL -e ISSUER -e AUDIENCE -v ./examples/apps:/app/apps:ro -v ./node_modules/jose:/app/node_modules/jose:ro node:24.13.0-alpine node /app/apps/both.mjs"
node cli.mjs check-app --url http://127.0.0.1:33021/api/me --container --start $start --stop "docker rm -f $name"
```

Expect six passes, **Ready** and exit 0. The two read-only mounts supply the bundled app and its library. The app listens on all interfaces inside the container. Docker exposes it only on the host's loopback address. The container reads keys from `http://host.docker.internal:4310/keys`. The `-e` options forward the settings supplied by QuantumShift. On native Linux Docker Engine, add `--add-host host.docker.internal:host-gateway` before the image name.

If interrupted, use `docker ps -a --filter "name=^/$name$"` in the same session. Only if that sample remains, remove it with `docker rm -f $name`.

### Reading the result

**Cookies.** Browsers drop a cookie of more than 4,096 bytes. The signature of an ML-DSA-44 login alone takes 3,227, so QuantumShift fails a login that would not fit, even if the app accepts it. The test logins are as long as a real one from [authentik](research/authentik/README.md), a login server: 1,145 characters before the last dot, and 4,373 with the signature. That does not fit. Yours may be shorter. Count the characters before the last dot of one of your logins and pass the number with `--login-length`. Up to about 860 fit.

The app check exits with 0 if the app is ready, 2 if it is not ready or not proven, and 1 if the check could not run. Add `--accept rsa` if the app should not accept quantum-safe logins yet, and `--json` for a result a script can read.

When your app passes, open **Switch** and enter two times: how long your apps remember the key list, and how long a login lasts. You get the three steps with their times. **Test this plan** then runs them with real test keys, twelve model apps and a fast clock. It also shows what happens if one number is wrong, or if you don't wait. It tests the plan, not your own app.

**This problem is real.** PyJWT is a Python login library. Versions 2.0.0 to 2.4.0 reject the whole key list when they find an ML-DSA key in it. An app that is already running carries on with the keys it remembers, and refuses every login after its next restart. Versions 2.5.0 and 2.15.1 skip the key. We then tested 27 libraries in 8 languages. With versions from December 2024, 12 of 27 refused a normal login after the change, 2 of them only when the new key came first in the list. With the newest, 4 still do, 1 of them only in that order. [See the list and what to do](research/libraries/README.md). [Try it with the Python sample](examples/apps/python-app.py), or read [how it was tested](challenge/MILESTONE-11.md).

**What a result covers.** Six checks against one page of one test copy. The new key comes first in the list, which is the harder order: none of the library versions we tested failed only with the new key last. If a normal login fails, the check tries the new key last too, and says if that is a quick fix. If the original login recovers without consistent success on the spare key, the change remains unproven.

- The app must read its keys from an address. Apps with the key typed into their settings can't be checked.
- The new key is ML-DSA-44 unless you choose ML-DSA-65 or ML-DSA-87. The library tests, the scan and the switch plan cover ML-DSA-44 only.
- The made-up keys cover an unknown type, algorithm and curve. Other odd entries, such as an unknown `use`, are not tried.
- With several processes, each login is sent often enough to very likely reach them all: 34 times for four. That is a strong hint and not a proof.
- 400, 401, 403, 422 and redirects count as refused. Every other status outside 200 to 299 fails the check.
- Containers were tested with Docker on Linux and the bundled sample on [Docker Desktop for Windows](challenge/MILESTONE-21.md). Docker Desktop for Mac remains untested.
- A login split over several cookies is not tested.
- The likely cause is a guess from the app's answers. Its own log is the proof.

Use synthetic inputs only. QuantumShift keeps signing keys and generated logins out of its reports. Reports name the page you tested, without its query. Parts of the address that look like a login, a key, an email address or a long random value are hidden. The browser does not save the address or the audience. App names and cookie or header names can appear in reports and browser settings. Never put credentials there. Starting a new check replaces the previous report of that kind, even if setup fails. With `--start`, the output of your app stays hidden. Only if the app does not start, you see its last 20 lines, with anything that looks like a login, a key or a password hidden, and with the values you gave in `--env` hidden. This can miss a secret, so read the lines before you share them.

## Attack-test your own key

The scan looks at your libraries and the app check looks at your running app. This looks at the key itself — the public half of the key that signs your logins. It says whether a login signed with that key could be forged today, and whether the key is quantum-safe. It reads a public key only, never a private key, and sends nothing.

Pass a PEM public key, a JWK, or a JWKS key list.

```sh
node cli.mjs check-key --key examples/keys/weak-close-primes.jwks.json
node cli.mjs check-key --key examples/keys/ml-dsa-44.jwk.json
```

The first sample has two primes that sit too close together, so Fermat's method factors it in a fraction of a second. QuantumShift then rebuilds the private key and prints a forged **admin** login that verifies against the public key you gave — paste it into [jwt.io](https://jwt.io) to see it accept. Expect **Broken** and exit 2. The second is an ML-DSA-44 key; expect **Quantum-safe** and exit 0.

It also flags RSA keys below 2,048 bits, keys with the ROCA fingerprint ([CVE-2017-15361](https://en.wikipedia.org/wiki/ROCA_vulnerability)), and well-known example keys whose private key is public, and it notes that RSA, EC and Ed25519 keys are safe today but not quantum-safe. Read a key from standard input with `--key -`, and add `--json` for a result a script can read.

The local site has the same tool under **Attack a key**. The key is read on this computer only; the hosted demo attacks two built-in sample keys and never takes yours. What a key check cannot find is in the [threat model](THREAT-MODEL.md).

## Open the rollback dashboard

This older part of QuantumShift reviews a proposed schedule, shows which verifier missed a key and retests a suggested correction. It uses a synthetic campus service and a fixed Node.js adapter.

From the project root, use Node.js 24.13.0 and the checked-in lockfile.

```sh
npm ci --ignore-scripts
npm run dashboard
```

Open the printed loopback address. The port changes on restart. Press Ctrl+C in the terminal to stop the server.

![The campus rollback at 75 seconds denies 29 restored logins. The paired 93-second retest passes all 600 checks.](challenge/dashboard.png)

The picture shows an earlier version, which proposed 93 s. The assistant now proposes 91 s, [the earliest second that passes](challenge/MILESTONE-10.md).

1. Select **29 mismatches** to inspect the failed checks. Switch the plan selector to **Retested** to compare with the same filter.
2. Open **Key fetch timeline**. Select a cell or use the arrow keys. At a 50 s first fetch with no delay, the submitted plan gets HTTP 401. The retest gets HTTP 204. Each column represents a different first fetch time. Gray cells would finish after the warm-up window.
3. Choose **Configure** to edit the schedule, caching, delivery delays, lifetime and header limits. **Import JSON** accepts a [version 1 contract](examples/campus.json), a [plan](examples/rollback.json), or both as `{"contract": …, "plan": …}`. A single file replaces its own section only. Use synthetic numeric settings and keep credentials out. **Save JSON** downloads both sections.
4. **Load retest** copies the proposed time into the editor. **Run verification** submits the editor contents to the local engine. The previous result stays visible until the next review completes. A missing timing bound can produce an incomplete review.
5. **Run history** keeps ten runs in the current tab until reload. Opening a run replaces the editor contents. **Export** downloads the selected evidence, contract, proposal, single test or [offline regression ZIP](#replay-a-review-without-the-checkout).

The dashboard supports the version 1 ML-DSA-44 to RS256 rollback with the reference adapter. It never stages changes or deploys. The browser loads assets from the local server and stores only the theme preference across reloads. See [dashboard evidence and browser checks](challenge/MILESTONE-02.md).

## Check request size and key identity

Open either check under **Migration** to run it. Each exports separate evidence JSON and preserves the rollback verdict and history.

- **Request size (Q3)** starts with a synthetic 32-character multilingual name and an 8,000-byte parser limit. Compare the short path and deep link, then try the 32-character ASCII profile with the same limit. The chart shows the URL plus field names and values. The table compares an assertion and cookie together with single-credential controls. Nine profiles and limits of 4,096–16,384 bytes are supported.
- **Key identity (Q4)** compares three synthetic ML-DSA-44 cases. Select **Reused ID**, **Retained key** or **Distinct IDs**. Compare each session across cached, fresh and explicitly refreshed public snapshots. A rotation stays blocked while the cached verifier cannot process new sessions. The download includes all three cases.

These checks use a reference handler and controlled snapshots. They accept no remote URLs or user key material. See [the measured comparison](challenge/MILESTONE-06.md) or run `node --test test/compatibility.test.mjs` to check all 324 saved transport cases and the identity controls.

## Replay a review without the checkout

Choose **Export → Offline regression package** on a rollback review or **Offline regression ZIP** in the key retirement results. The dashboard reruns the selected inputs and checks both review IDs before download. Pending edits are excluded. The CLI also writes `regression.zip` alongside each rollback or retirement report, including `npm run rollback` and `npm run retirement`. JSON-only commands write no files.

Extract the entire ZIP into its own empty folder. Use the exact Node version printed in its README (24.13.0 for the challenge examples). The ZIP includes the runner, its two runtime dependencies and their licenses. It needs local loopback access. No project checkout, agent, npm install or external service is required.

| From the extracted directory | Result |
|---|---|
| `node replay.mjs --compare` | Recomputes each included review ID and verdict. Exit 0 means the recorded outcomes were reproduced, even if a plan was blocked. |
| `node replay.mjs` | Checks the submitted plan. Exit 0 means ready, 2 blocked, 3 incomplete and 1 an input or execution error. |
| `node replay.mjs retested.json` | Checks the proposed change if one was retested. A proposal may still be blocked. |
| `node replay.mjs my-plan.json` | Checks a new plan against the exported owner contract. Copy `submitted.json` to a new file and edit only the proposed second. |
| `node --test regression.test.mjs` | Fails unless the selected plan is ready. Defaults to the submitted plan. Set `QS_PLAN` to a plan path to select another. |

For both bundled demos, the regression test should fail on the submitted plan. To check the retest in PowerShell, run the following inside the extracted folder.

```powershell
$env:QS_PLAN = 'retested.json'
node --test regression.test.mjs
Remove-Item Env:QS_PLAN
```

On POSIX shells use `QS_PLAN=retested.json node --test regression.test.mjs`. Leave the bundled files intact. Their checksums detect changes, and the manifest itself is unsigned. Only run packages from sources you trust. See [standalone validation and limitations](challenge/MILESTONE-04.md).

## Check key retirement

In the dashboard, open **Migration → Key retirement** and choose **Verify retirement**. The proposed cutoff at 900 s rejects 59 still-valid sessions. Compare the last valid second under the two schedules, then select **Load 959s** and verify again. **Evidence JSON** saves the retirement results separately from rollback history. Changes clear the displayed evidence.

Run the same example from the terminal or supply your own [owner requirements](examples/retirement.json) and [proposed cutoff](examples/early.json).

```sh
npm run retirement
node cli.mjs retirement --contract examples/retirement.json --plan examples/early.json
node cli.mjs retirement --contract examples/retirement.json --plan examples/retire-ready.json
node challenge/retirement-matrix.mjs
```

The demo exits 0 if it reproduces both the expected block and successful correction. The individual reviews exit 2 and 0 respectively. Missing owner timing can return 3. Invalid inputs and execution errors return 1. Add `--json` to a Node review command to print JSON without writing a report. Otherwise the printed folder contains Markdown, evidence JSON, a portable ZIP and a single-file test for the checkout. Run the latter from the project root with `QS_PLAN` set to the path of a retirement plan.

| Owner field | Version 1 meaning |
|---|---|
| `direction` | `forward` issues RS256 from second 0, then switches to ML-DSA-44. `rollback` issues ML-DSA-44 from second 60, then switches to RS256. |
| `lastIssuedAt` | Inclusive last second of outgoing issuance. The fixture issues once per second for 1–120 seconds. The next second is the switch. |
| `lifetimeSeconds` | 600–86,400 seconds with zero clock tolerance. |
| `deadline` | Latest permitted cutoff, an integer from 0 to 87,000 seconds. |
| `mode` | `planned` requires every valid session to survive. `revoke` requires rejection from the switch and disables timing suggestions. |

Set the contract's `version` to 1 and `target` to `ML-DSA-44`. Only `version` and `retireAt` (0–87,000 seconds) belong in the proposal. The verifier models immediate removal of the outgoing algorithm from the allowed list. It uses ephemeral keys and a fixed 4,096-byte local HTTP limit. It does not model propagation or cached public keys in this scenario. See the [measured comparison](challenge/MILESTONE-03.md).

## Run the rollback comparison

Use Node.js 24.13.0. Its Web Crypto ML-DSA implementation is experimental. From a fresh checkout run

```sh
npm ci --ignore-scripts
npm run rollback
npm test
```

Open the printed `out/rollback-…/index.html` locally. Select the first fetch at second 50 in the no-delay row. A fresh verifier accepts a new RSA login while the existing verifier still holds keys A and B and has made no new lookup. The second card shows the proposed schedule after a full rerun. The default demonstration exits successfully when it reproduces both the expected block and the successful retest.

| Rollback | Unexpected denials | Result in this fixture |
|---|---:|---|
| 75 s | 29 of 147 histories | Blocked |
| 90 s | 1 of 147 | Blocked when the response is delayed |
| 91 s | 0 of 147 | Ready for review |

These are deliberately varied histories, not estimates of affected users. Real HTTP requests go to a disposable loopback listener. JOSE verifies real signatures and decides when to refresh. A worker controls time and serves simulated public key responses in memory. The intermediary is primed at −1 s. The backup RSA key C is published at 0 s. Clients first read keys at each integer second, with 0 or 3 s delivery time, completing by 74 s. This gives 75 immediate and 72 delayed histories. Each review runs 600 assertions including continuity, identity, wrong audience, wrong issuer, changed signature and expiry. Results are specific to this model.

### Reconfirm delayed delivery on the real clock

Run `npm run reconfirm` to repeat the Q6 timing check. Keep the machine awake for about 100 seconds. An isolated key service on loopback holds two copies of the same response for three seconds. One delayed resolver sees the restored login at 90 s, the other first sees a new restored login at 93 s. The first retries its unchanged token at 94 s.

For a quick comparison, run `npm run reconfirm -- --recorded`. It reads the saved elapsed-time trial and reruns both controlled plans. The standard test suite uses this recorded path and skips the real wait. For machine-readable output use `node research/rollback/reconfirm.mjs --json`, optionally with `--recorded`.

Exit 0 means the experiment reproduced the expected results, including the blocked 90 s plan. Exit 2 indicates a different outcome under qualifying timing, 3 means inconclusive timing or evidence, and 1 indicates an execution error. Only public key delivery uses HTTP in the elapsed trial. The controlled replay separately measures HTTP login status. See [the timing evidence and limitations](challenge/MILESTONE-05.md).

### Check Q7 policy controls

Run `npm run evaluate:q7` to test rollback and planned key retirement in both directions. In the rollback dashboard, open **Checks → Policy controls** and switch between **Submitted** and **Retested**. Each rejection needs HTTP 401, the verification layer and the required JOSE reason. Issuer, audience and expiry also require the matching claim name (`iss`, `aud` or `exp`). A transport refusal cannot satisfy a rejection check.

Rollback includes three expiry checks and one each for wrong issuer, wrong audience and altered signature. Retirement checks the incoming signer against those three invalid inputs and tests expiry of the outgoing session under overlap. The CLI and JSON reports separate controls from the overall verdict. A schedule can pass every rejection check and still block valid logins.

A missing or duplicate required history prevents READY. A known violation remains BLOCKED even with missing evidence. Unmeasured controls appear as `policy: null` in JSON. Review IDs include the checker. Restart any older dashboard process and rerun verification before using the new results. See the [Q7 measurements and test boundaries](challenge/MILESTONE-08.md).

### Reproduce the Q8 evaluation

Run `npm run evaluate:q8` for the comparison tables or `node evaluation/q8/run.mjs --json` for the scored cases. Allow about a minute. This uses disposable loopback listeners and synthetic sessions. The runner checks the [frozen protocol and inputs](evaluation/q8/PROTOCOL.md), compares all 20 proposals with the precomputed labels, then scores suggested changes separately. A disagreement with the reference or an unexpected edit on a ready or incomplete plan causes a nonzero exit. A correctly identified block is an expected result.

Replay and a schedule-aware formula tied on these cases. The [evaluation log](challenge/MILESTONE-07.md) covers the missed logins, extra waiting time and one retest that still failed. The labels came from a separate calculation by the same author. This is now a regression set.

### Compare migration checks

| Command | What it runs |
|---|---|
| `npm run evaluate:extended -- --recorded` | Check the published counts against the frozen cases and print six tables. No new requests. |
| `npm run evaluate:extended` | Run the live comparison with new synthetic keys and loopback requests. Allow a few minutes. |
| `npm run --silent evaluate:extended -- --json` | Write the live scorecard to standard output. Timings and Node warnings go to standard error. |

Read each table separately. The units include individual requests, snapshot scenarios and entire migration plans. A missed block is an invalid case the method would allow. An incorrect block rejects a valid case. An expected block can reproduce successfully. A broken control, missing coverage or unexpected replay result makes the command fail.

In the 22-plan rollback sweep the per-layer checklist missed eight blocks. The schedule-aware formula and full replay both matched every reference decision. The [comparison report](challenge/MILESTONE-09.md) shows where the simpler checks worked and how much extra time the assistant suggested. The [scorecard](challenge/extended-results.json) contains no signed sessions or keys.

### Review your own schedule

Start from the [owner requirements](examples/campus.json) and a separate [proposal](examples/rollback.json). Version 1 accepts a single integer rollback time and the fixed RS256 → ML-DSA-44 → RS256 scenario. No remote endpoints, production keys or application source are accepted.

```sh
node cli.mjs verify --contract examples/campus.json --plan examples/rollback.json
node cli.mjs suggest --contract examples/campus.json --plan examples/rollback.json --review REVIEW_ID
node cli.mjs verify --contract examples/campus.json --plan examples/ready.json
```

Replace `REVIEW_ID` with the submitted review's printed ID. The first two return 2 because the original plan remains blocked. The third returns 0. Exit 3 means incomplete evidence, and 1 means invalid input or execution failure. Add `--json` for machine output with no report writes. A review identifies the contract, proposal, adapter, engine, runtime, lockfile and outcomes. A changed input invalidates the old ID. A rollback review never stages policies.

- The [schema](src/contract.mjs) bounds time in whole seconds. Missing or null cache/timing bounds produce INCOMPLETE. Unsupported fields and targets are rejected. The example permits a 900-second lifetime and a latest rollback of 120 s.
- The assistant only considers a timing adjustment for missing backup keys with zero retries. The proposed 91 s comes from the last denied key response, installed at 61 s, plus the 30 s cooldown. It is tested under the same contract. It is neither a general waiting rule nor proof of production readiness.
- Each report folder includes Markdown, JSON, the portable ZIP and a separate single-file regression test for this checkout. To use the single file, run the following from the repository root in PowerShell, replacing the example report directory.

```powershell
$env:QS_PLAN = 'examples/ready.json'
node --test out/rollback-EXAMPLE/regression.test.mjs
```

Change `QS_PLAN` to `examples/rollback.json` to see the original failure. No model or network service is needed after installation. With Codex, ask the QuantumShift skill to compare the bundled rollback and explain the first failure. The read-only MCP tool `audit_demo_migration` accepts `scenario: "rollback"` with `target: "ML-DSA-44"` for a compact comparison.

## Original campus migration audit

Use Node.js 24.13.0 (tested on Windows). Its Web Crypto ML-DSA implementation is experimental. The warning on stderr is expected. On a fresh checkout use `npm ci --ignore-scripts`. Dependencies are already installed in the original workspace.

```sh
node cli.mjs inspect ML-DSA-44
node cli.mjs audit ML-DSA-44
node cli.mjs audit ML-DSA-65
node --test test/demo.test.mjs
```

The first command only reads [the policy](example/auth-policy.mjs). Each audit creates a new directory under `out/` with a Markdown review, JSON evidence and a preview diff. Add `--json` to print evidence without file writes. Exit 0 means ready for review, 2 means a required check failed and 1 indicates an execution error. The comparison intentionally includes failed direct changes.

- **44** tests a staged migration under the sample's 4,096-byte request header limit.
- **65 and 87** exercise the same policy with larger signatures. Both should block in the original fixture. The tool never chooses a different target or changes a limit to get a pass.
- **Approve a copy** only after reviewing the evidence. Run `node cli.mjs stage ML-DSA-44 --approve REVIEW_ID` using the identifier printed in your report. The CLI reruns checks and requires a matching ID. The resulting folder contains prepare, switch, rollback and retire policies. Rollback and retirement are alternative branches. The original file stays intact. The review ID detects a changed plan and is not authentication, a company approval, or a signed attestation.

## Use with an agent

The project [skill](.agents/skills/quantumshift/SKILL.md) tells Codex how to interpret the results. Example request for a new project session:

> Use $quantumshift to audit the campus API against ML-DSA-65. Show the exact diff, the first failure and what I should verify with the gateway owner. Stop before staging.

The optional MCP server uses stdio. Configure your client with executable `node` and a single argument containing the absolute path to `mcp.mjs`. Run `node mcp.mjs` directly through the client so the protocol stream stays clean. No client configuration is changed by this project. Two tools are available, `inspect_demo_policy` and `audit_demo_migration`, each accepting a `target` of ML-DSA-44, ML-DSA-65 or ML-DSA-87. They have no write or deployment tool.

## What the original audit measures

The engine reads one literal JavaScript configuration and generates a rule-based patch. It applies the diff in memory, parses the resulting policy as data and runs the bundled [API adapter](example/course-api.mjs) with ephemeral key pairs and synthetic claims. The [JOSE library](https://github.com/panva/jose) signs and verifies tokens. An HTTP/1.1 listener bound to 127.0.0.1 checks whether the request fits. It does not authenticate the HTTP request. JOSE decisions are tested separately.

Key distribution uses manually controlled local snapshots. Sessions are represented by bearer tokens with a virtual clock and no clock tolerance. There is no live identity provider, real JWKS cache, production gateway, compromise response, revocation service, arbitrary repo scan or autonomous deployment. The skill supplies AI assistance only when an agent invokes it. The CLI does not send code to an AI service. An agent client may process its own tool outputs.

The migration assumes an approved overlap with separate keys for each algorithm. Production use needs its own authorization policy and tests. See [RFC 9964](https://www.rfc-editor.org/rfc/rfc9964.html), [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html) and the [research review](research/full-text-review.md) for context.

## Challenge evidence

Read the [changelog](CHANGELOG.md) or follow the [two-minute walkthrough](challenge/WALKTHROUGH.md) alongside the [evidence pack](challenge/EVIDENCE-PACK.md).

See the [build plan](BUILD_PLAN.md), [Codex evidence tracker](challenge/EVIDENCE.md) and [rollback research](research/rollback/README.md). The research experiments use separate isolated fixtures. The regression suite does not depend on those external checkouts or private papers.

## Made by

[Sanidhya77 on GitHub](https://github.com/Sanidhya77), for the GeeksforGeeks Build with Codex challenge.

## License

[Apache License 2.0](LICENSE). You may use, change and share QuantumShift, also at work. Keep the license and the [notice](NOTICE), and say which files you changed. Fonts, icons and four agent skills come from other projects and keep their own licenses, listed in the notice.
