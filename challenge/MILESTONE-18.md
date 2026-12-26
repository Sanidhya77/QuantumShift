# Milestone 18 · Independent research validation

26 December 2026 · Codex · gpt-6.3-astra · high · Windows x64, Node 24.13.0 and Python 3.13.9

**All 12 reader-edition results agreed with the original measurements in both key orders.** Two runs with fresh keys produced identical [observations](../research/libraries/validation/observations.json). Each run checked 72 inputs. The comparison is independent at the implementation level. The same project and an informed reviewer selected a sample with known outcomes.

## Decisions and evidence

The owner requested independent research validation, challenge documentation and local history. I selected three affected and three unaffected December 2024 integrations across JavaScript and Python. This covers a persistent failure, an order effect and an improvement. The other 21 integrations received a [source and documentation review](../research/libraries/validation/METHODS.md). No library data file needed correction.

The [earlier task list](../design/CODEX_TASKS.md) suggested medium effort. The [session export](codex-usage.json) records high effort. No manual setting choice was recorded. The export was taken during this request, so it lists the two commits below in `otherCommits`. It also attributes all six earlier review commits to the completed Milestone 17 request.

| Commit | Evidence |
|---|---|
| `1d6aaee` | [Protocol](../research/libraries/validation/PROTOCOL.md) fixed the sample, controls and agreement rules before the repeat |
| `191fa45` | [New driver](../research/libraries/validation/repeat.mjs), [Node reader](../research/libraries/validation/reader.mjs), [Python reader](../research/libraries/validation/reader.py), [scorer](../research/libraries/validation/score.mjs) and [regression tests](../test/library-validation.test.mjs) |

The earlier harness placed the wrong-signature comparison on one mixed list. If parsing that list fails, the comparison says little about signature handling. The repeat runs it against all three lists. It holds each test login and issuer constant across orders, uses a fresh reader process per case and reads the archive only after measurement. The fixture uses the project's jose signer and Node Web Crypto. It does not use the original runner or its adapters.

## Observed valid RSA logins

Each cell shows **new key last / new key first**. All twelve RSA-only baselines succeeded. The version pairs refer to the two archived snapshots. Node-jose had the same version twice, so these are eleven distinct versions or dependency pairs.

| Reader | 2024 version | 2024 outcome | 2026 version | 2026 outcome |
|---|---|---|---|---|
| node-jose | 2.2.0 | Refused / refused | 2.2.0 | Refused / refused |
| python-jose | 3.3.0 | Accepted / refused | 3.5.0 | Accepted / refused |
| jwcrypto | 1.5.6 | Refused / refused | 1.6.4 | Accepted / accepted |
| jose | 5.9.6 | Accepted / accepted | 6.3.1 | Accepted / accepted |
| jsonwebtoken with jwks-rsa | 9.0.2 with 3.1.0 | Accepted / accepted | 9.0.3 with 4.1.0 | Accepted / accepted |
| PyJWT | 2.10.1 | Accepted / accepted | 2.15.1 | Accepted / accepted |

Per run, 28 of 36 valid inputs were accepted and eight returned an unsupported-key error. No comparison was accepted. Of the 36 comparisons, 26 produced a verification refusal and ten returned an unsupported-key error. All twelve RSA-only comparisons produced verification refusals. On python-jose, even with RSA first, the valid login passed while the comparison encountered the unsupported key. Do not describe all 36 as explicit signature failures.

Each run had zero disagreements and zero inconclusive rows. The second execution repeated the same design on the same computer. It adds repeatability evidence without increasing the sample size.

## What the headline means

I recounted all 54 archived rows from their two order flags and compared the labels. In December 2024, 10 of 27 refused both orders and two depended on order. In December 2026, three refused both orders and one depended on order. The headline **12 of 27 and 4 of 27** counts integrations affected in at least one tested order. These are the original Linux measurements. Only the six selected integrations were freshly measured on Windows. Neither set of numbers estimates the share of deployed apps that will break.

## Reproduce from a clean checkout

Use the root lockfile and Python 3.13 with pip. The historical dependencies are for this experiment only. The setup script downloads them into the ignored `tmp/validation-18` directory. Set `PYTHON` to the Python executable if needed. The measurement uses disposable loopback listeners. It prints bounded labels on stderr and JSON on stdout.

```sh
npm ci --ignore-scripts
node research/libraries/validation/prepare.mjs
node research/libraries/validation/repeat.mjs > tmp/validation-18/repeat.json
node --test test/library-validation.test.mjs test/libraries.test.mjs
```

Exit 0 means the complete sample agreed. A mismatch or an inconclusive run exits nonzero. Compare the rows and summary when platform metadata differs. The two Windows files in this session had SHA-256 `73C05FCC6592AB34DB16B4AC9D1C7030C95DFBF6405774950E00B88E10B253FC`. Only the shared sanitized output is committed. No raw login, private key or child diagnostic is part of the observation file.

## Corrections and limits

- The first pinned install failed when pip printed a non-ASCII path on Windows. Enabling UTF-8 for that process fixed it. Both pinned installations then succeeded. npm warned about a deprecated transitive uuid version. Node warned that its ML-DSA Web Crypto API is experimental.
- The two snapshots pin the original direct reader versions. The old study did not lock its entire transitive environment. The repeat records its own npm locks and Python pins. It did not independently verify the historical release dates or repeat the 137-release sweep.
- The test covers a valid RS256 login alongside a public ML-DSA-44 key, with unique key IDs and cold readers. It cannot establish ML-DSA login support, cache behavior, availability in production or security of a live deployment.
- Nine targeted tests passed, including checks for reversed order, missing data, invalid controls and disagreement with the archive. PowerShell `npm test` passed all 159 tests in 68.6 seconds with zero failed, skipped or cancelled.
