# Milestone 17 · Independent review of readiness, switch timing and local data

26 December 2026 · Codex · Windows, PowerShell 7.6.9, Node 24.13.0

## Owner decisions and method

The owner asked for an independent review of the work described in [11](MILESTONE-11.md), [14](MILESTONE-14.md) and [16](MILESTONE-16.md), in that order of risk. They requested failing tests first, an account of unconfirmed suspicions, local commits with the existing identity, PowerShell verification and a refreshed Codex usage record. No publication or push was authorized. The implementation choices below are Codex's. The owner did not choose the new key ordering or the scanner's confidence rules.

I used disposable loopback apps, fixed test answers, generated test logins in memory, model schedules and synthetic text markers. I ran each new regression against the old behavior before changing the corresponding implementation. Each change and its tests are committed together. Test logs stay outside Git. The earlier milestones describe earlier builds.

## When Ready was wrong

[App regressions](../test/check-app.test.mjs) · `9e5f13f` · all four new examples returned `READY` before the fixes.

| Fixture | What went wrong | Result now |
|---|---|---|
| The app fetched the new list, never accepted the spare and recovered after two refusals | Temporary failure counted as adoption | `NOT_PROVEN`. No adoption time is recorded. A sustained lockout still fails. |
| A reader refused the list when the unfamiliar key came first | The test always put the familiar key first | `NOT_READY` with a 401 on the normal login after the change. The check now uses the new key first. |
| The new signer alone accepted an expired login | Only the original signer had an expiry control | `NOT_READY` with the failing signer's algorithm |
| The new signer alone accepted the wrong test signature | Only the original signer had a signature control | `NOT_READY` with the failing signer's algorithm |

There are still six result rows. When a valid new login passes in both mode, the final two rows include both attempts in JSON. RSA-only mode has a different expectation. A single ordering cannot establish every permutation. This change targets the order-sensitive behavior in the library research.

## When Holds was wrong

[Model regressions](../test/rehearsal.test.mjs) and [display tests](../test/site-plan.test.mjs) · `376cfb9` · three custom cases returned `HOLDS` before the fixes. All three now return `BREAKS`.

- With a 600-second cache, a switch at second 600 and lifetime 300, a login issued at 599 remains valid at 898. Removing the old key at 898 locked out a reader refreshing at that exact instant. The old sample included the reader just before removal and missed the one at removal. Both phases are now included among the twelve readers.
- With a one-minute cache and five-minute lifetime, switching and retiring at minute ten happened beyond the drawing. The model extends the final interval to cover the custom scenario. The first refusal was at minute ten.
- A passing comparison listed before a failing plan supplied the overall verdict. The engine now requires exactly one scenario named `plan` and uses its verdict.

Two separate synthetic presentation tests failed before the fix. A result with one invalid acceptance and zero refusals got a green wall. The exported plan could include a result from different times. The wall and export now describe invalid acceptances and the export checks both timing inputs.

These are custom model and presentation cases. The site accepts only preset time pairs and builds the scenarios itself. I did not reproduce a lockout on a preset plan or observe an actual invalid acceptance in the worker. The model assumes clocks agree, readers refresh periodically and the declared lifetime is correct.

## Reports and local data

[Site tests](../test/site.test.mjs), [CLI and transport tests](../test/check-ways.test.mjs) and [Chromium](site.browser.mjs) · `f959cae`

- A failed setup left an older Ready result in state and available for download. Starting a valid new run clears that report slot in the server and client. The other slot stays separate. The regression checks both download formats and the Switch screen.
- A custom path marker appeared in the result stream, saved state and reports. Chromium retained the full URL including a query marker. The activity log and reports now show only fixed example paths or a generic route. Saved form preferences exclude URL and audience, including on reloading old settings.
- A managed child could print its input into the parent transcript. The test used a harmless marker. The CLI now suppresses command text and child streams, including stop commands. This costs some startup diagnostics. The application can still write its own logs.
- A changed URL passed directly to the internal sender reached a mocked transport. The sender now revalidates a copy immediately before the request. No packets were sent by that test. The normal UI and CLI already validated the initial address.

## Package evidence

[Scanner regressions](../test/scan.test.mjs) and [Chromium](site.browser.mjs) · `e3b8aed`

- An alias for node-jose 2.2.0 hid a known lockout. The scanner follows npm alias identities in manifests and old and new npm locks. A syntactically broken lock previously suppressed the manifest, producing CLI exit 1 in the fixture. The manifest now identifies the lockout, exit 2, and the broken lock remains listed.
- A Go replacement selected go-jose 4.1.7 despite a requirement for 4.1.9. The previous helper rule falsely credited the newer release. Both affected rows now flag the lockout. Local replacements have no version evidence.
- A dependency source URL appeared verbatim as a version. The fixture now shows an unknown version without the source. The scanner limits reported version strings and handles malformed values.
- An untested future major release inherited Works. I changed that previous test expectation to Unknown. Nearby matching measurements can still support an inference. The UI now labels that inference and warns when another file could not be read. The old recommendation of 2.3.2 or newer for Auth0 Go middleware crossed a known regression in 3.x. Advice now names the specific fix in that case.

The scanner reads declarations and selected lockfile formats. It does not run package managers, resolve full dependency graphs or prove which code is active. The underlying library measurement files were unchanged.

## Suspicions that did not reproduce

I found no generated signed login or private signing key in the observed event data, downloads or published key lists. Response bodies were absent from the check results. Redirects were not followed. I did not confirm an off-computer delivery through the normal CLI or page. The URL and child-output tests demonstrate data paths with markers, not a real credential disclosure. App names, carrier names, file names and other visible labels must remain synthetic.

I did not establish whether an arbitrary redirect means a login was refused, whether every process behind an uneven load balancer was sampled, or whether a live app refreshes on schedule. No live services, Docker setup, external network targets or private research files were used. No live sign-in or production migration is claimed.

## Verification and corrections

| Local check | Observed |
|---|---|
| `node --test test/check-*.test.mjs test/site*.test.mjs` | 68 passed |
| `node --test test/rehearsal.test.mjs test/site-plan.test.mjs` | 18 passed |
| `node --test test/scan.test.mjs` | 11 passed |
| `node --test test/demo.test.mjs` | 5 passed, including read-only MCP |
| `node challenge/site.browser.mjs` | All 11 Chromium flows passed after `e2b67fa` scoped the test timeout |
| `node cli.mjs audit ML-DSA-44` | REVIEW, exit 0 |
| `node cli.mjs audit ML-DSA-65` | BLOCKED, HTTP 431, exit 2 as expected |
| PowerShell `npm test` | 153 passed in 86.3 seconds, exit 0. No failures, skips or cancellations. |
| `node --test test/docs.test.mjs test/codex-usage.test.mjs` after the export | 4 passed |

The targeted suites overlap. Their counts should not be added. Node printed experimental ML-DSA Web Crypto warnings.

After the full suite I ran `node challenge/codex-usage.mjs > challenge/codex-usage.json`. The [generated record](codex-usage.json) includes 28 requests. It records the current request as `gpt-6.3-astra` with high effort. This request was still open at export, so its end is null and the five preceding change commits appear in `otherCommits`. The final documentation commit necessarily follows the snapshot. I left the generated attribution untouched.

Playwright expected a missing browser build. I pointed `QS_CHROME` at the installed Chromium headless shell 1217. The first privacy flow left Ready in the shared test server, so the next sample test correctly failed. I added the failed-setup path and waited for Switch to render before reading its message. The interactive restart then timed out while the browser displayed events. Raising the wait for all flows made the separate cached-app timeout test exceed its own deadline. Only the interactive restart now gets 30 seconds in the browser harness. Application timeouts are unchanged.
