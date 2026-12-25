# Milestone 01 · Verify and improve a planned rollback

18 December 2026 · Windows · Node 24.13.0 · npm 11.6.2 · jose 6.3.1

The owner asked Codex to start building the combined verifier and migration assistant, keep a local Git history and document challenge evidence. The exact model and reasoning-effort settings were unavailable when this was written. On 25 December both were read from [Codex’s own records](codex-usage.json): gpt-6.3-astra, effort high. This log records actions, decisions and results. No migration was approved or deployed.

## Work performed with Codex

| Commit | Change | How it was checked |
|---|---|---|
| `89ebc92` | Started main from the actual pre-existing campus demo and research. Reviewed the file list and excluded private papers, imports, temporary files, secrets and generated output. | Five existing tests passed. The 44 audit returned 0. The 65 audit returned 2 with HTTP 431. The three direct-switch failures remained separate. |
| `74c34bc` | Split owner requirements from the proposed schedule and stored the original evaluation labels before implementing the new resolver. | Three new tests rejected overrides, unknown coverage and incorrect decisions. |
| `7625879` | Implemented signed requests through the loopback HTTP parser and JOSE verifier, with a worker-local clock, fresh and persistent resolvers and a modeled key service. | Four engine tests including an independently specified timeline. Corrected a prediction error described below. |
| `26aa88b` | Added verify, suggest and demo commands, a bounded timing correction, interactive HTML, JSON, Markdown and a regression test export. | Ran the exported test against the original and revised plans. Headless Chrome at 1280 and 375 px verified 147 clickable histories, 29 mismatch marks, the 50 s comparison and no horizontal document overflow. |
| `628aed1` | Extended the two-tool read-only MCP interface and bundled skill. Added a read-only CI job matrix. | The MCP client returned the direct engine's ID and rejected an unsupported rollback target. Re-ran the five original tests and both sample audits. The clean local clone passed all 14 tests and reproduced both review IDs. Hosted CI has not run. |

## Evidence that changed the implementation

- **Incorrect prediction.** In the [frozen profile](../test/fixtures/evaluation.json), Codex labeled 47 s as blocked. Two of the three original labels matched. The fetch at 33 s completed at 35 s. A 12 s cooldown allows a retry exactly at 47 s. A direct probe confirmed HTTP 401 and no lookup at 46 s, then HTTP 204 and a lookup at 47 s. The test now checks both sides, with the mistaken original label preserved for audit. This profile is no longer a blind evaluation.
- **A false pass in the test infrastructure.** Direct export execution failed on the faulty plan as intended. A child test runner under the parent suite initially exited 0 without discovering the exported test. Removing the inherited Node test context and requiring the named test in the output fixed that harness. The test must now fail for the expected missing key and pass on the corrected schedule.
- **Browser check.** The first width assertion incorrectly required the document to fill the scrollbar gutter. It was changed to detect actual horizontal overflow. The measured widths were 1265 and 360 px inside 1280 and 375 px viewports.

## Results and limits

[Machine-readable comparison](rollback-results.json) records the synthetic campus contract and sanitized results. Run `npm run rollback` to obtain the interactive comparison and `npm test` for the three-second delay case, boundary tests, approval checks and regression export. For 90 s, supply a JSON plan with version 1 and rollbackAt 90 to the [verify command](../README.md).

Each schedule ran 600 assertions. At 75 s there were 13 unexpected denials across 75 immediate histories and 16 across 72 delayed histories. At 90 s the fetch at 58 s that finished at 61 s still failed. At 93 s all 147 histories passed. The synthetic signer, clock, publication schedule and delivery bounds are controlled. HTTP status, JOSE verification and lookups were observed. These results describe this reference adapter. The [earlier external application](../research/rollback/README.md) remains a separate control.

The assistant changed only the rollback second. It tested a conservative candidate, without searching for the earliest passing second. The comparison includes expected denials for changed signatures, incorrect audience and issuer, and expiry. The 120 s sum-of-lifetimes check would reject all three schedules, including the 93 s example. Passing the tested cases does not establish that 93 s is safe for all timings.

## Reproduction and remaining work

A fresh local clone at `628aed1` installed 96 packages from the lockfile using `npm ci --ignore-scripts --no-fund --no-audit --prefer-offline`. The stock suite passed 14/14 in approximately 21 s on Windows. The original and revised review IDs matched the development directory. The generated regression test embeds the contract and requires this project's runner. It is not a standalone dependency-free test.

Future work includes a genuinely new evaluation case, a test export usable independently of the checkout, a public bibliography without private file links, and hosted CI and release verification after authorization. Neither GitHub publication nor challenge submission has occurred.
