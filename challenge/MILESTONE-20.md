# Milestone 20 · A public demo and a private app check

29 December 2026 · Codex · [gpt-6.3-astra, high](codex-usage.json) · Windows PowerShell · Node 24.13.0 · implementation `e385af8`

The usage export ran during this request. Its end time was still empty, so the script listed the implementation under `otherCommits`. The next export after completion can associate commits with the finished interval.

The owner asked how far the project had progressed, compared student hosting options and approved publishing a new QuantumShift project on the free Netlify team. The [live site](https://quantumshift.netlify.app/) uses [this deployment](https://app.netlify.com/projects/quantumshift/deploys/6b334af6cec641f732ecfc95). It was uploaded manually. The GitHub branch and releases were left alone.

## How to try it

1. [Choose Report service](https://quantumshift.netlify.app/#/check) and run six checks. An existing RSA login fails after the new key joins the list. Save the HTML report.
2. Test the updated sample from the report. The six checks pass. Next, choose Billing app. Its old key list can hide the failure until the sample restarts.
3. [Test the switch](https://quantumshift.netlify.app/#/switch). The same worker as the local app compares a proposed schedule with two deliberately failing comparisons. It signs and verifies synthetic logins on a simulated clock. The cache lifetime is an assumption chosen by the visitor.
4. [Check library versions](https://quantumshift.netlify.app/#/libraries) in the browser. For a private test app, [download the web edition](https://quantumshift.netlify.app/quantumshift-local.zip), extract it and follow `START-HERE.txt`. A cloud function cannot reach a developer's loopback address.

## What changed

- [Build script](../hosting/build.mjs) stages 55 files under `tmp/qs-netlify`, including a 51-file local web ZIP. The allowlist excludes Git history, university papers, local reports and Codex logs. Build from the repository root with `node hosting/build.mjs`. Deploy only the staged directory with its own Netlify configuration. The uploader leaves a project reference in `.netlify/state.json`. The build checks its shape before allowing a repeat build.
- [Netlify function](../hosting/functions/demo.mjs) accepts only a sample identifier or two preset times. It creates a separate issuer and app on disposable loopback ports per sample and closes them after the check. It returns buffered events and the report to the requesting tab. There is no shared last-report endpoint. App URLs, custom claims, scripts and private keys have no input in the hosted workflow.
- The function checks origin and JSON shape, caps input at 256 bytes and limits simultaneous runs per instance. [Function configuration](../hosting/functions/demo.mjs) requests 12 calls per minute per IP and domain. Traffic capacity remains unmeasured. No load test was run. The host still handles ordinary network metadata.
- The local web ZIP includes the app check and plan worker. It needs npm dependencies and excludes CLI and MCP commands. The public site cannot deploy a user's migration.

## Verification

- `npm test` in PowerShell passed all 169 tests with no failures, cancellations or skips in 74.1 seconds.

- PowerShell ran all 77 check and site tests, including [three hosted tests](../test/site-hosted.test.mjs), and all five demo tests. ML-DSA-44 returned REVIEW (exit 0). ML-DSA-65 returned the expected HTTP 431 block (exit 2). Node reported the experimental ML-DSA Web Crypto warning.
- For a 10-minute cache and 30-minute login lifetime the hosted handler produced 36 rows. The proposed schedule held and both comparisons broke. Concurrent good and failing sample requests produced separate reports.
- The ZIP extracted successfully. A lockfile install with scripts disabled and startup on a disposable port returned an idle state. The downloaded bytes matched the rebuilt ZIP. SHA-256 `2f9d8c1c4dcc060c7f968ea9949fc0d1828da46722bdff8c8d995c489e0e6010`.
- [Chromium test](hosted.browser.mjs) uses the Playwright setup of [the local site checks](site.browser.mjs). Run `node challenge/hosted.browser.mjs` against the staged files or append `--live` for the public URL. Both runs exercised report download, the updated app, the billing restart, switch results, a synthetic requirements file and the 390-pixel layout. The four POSTs carried only sample IDs and preset times.
- The first live run failed its console assertion. The production response added Netlify's public toolbar, whose embedded frame tried to run inline script and style. Chromium blocked both. The repeat reports the frame warnings separately when the Netlify toolbar is present. Application errors still fail the test. The policy stayed in place.

## Still open

The [release tasks](../design/CODEX_TASKS.md) include a fresh-clone walkthrough, Docker Desktop checks, a CI example for consumers and release copy. A public demo does not establish production readiness or complete the challenge submission.
