# Milestone 04 · Independent regression packaging

19 December 2026 · Windows · Node 24.13.0 · Codex gpt-6.3-astra, effort high, [from Codex’s own records](codex-usage.json)

[Recipient instructions](../README.md#replay-a-review-without-the-checkout) · [Packager](../src/portable/package.mjs) · [Standalone runner](../src/portable/replay.mjs) · [Isolation tests](../test/portable.test.mjs)

## Decision and build history

The owner asked for the next planned milestone, independent regression packaging. Both existing exported tests resolved an import from the current working directory. That required the maintainer to obtain the same checkout before running a test. Codex retained these small tests for existing users and added a ZIP that carries the exact verifier, contract and reviewed plans.

| Commit | Work | Verification |
|---|---|---|
| `5194c34` | Built a shared ZIP exporter for rollback and key retirement CLI reports. Included the Node test, direct replay command, dependency licenses, checksums and instructions. Kept JSON-only output free of filesystem writes. | Exported both demos into temporary directories, extracted each ZIP into another directory outside the checkout and disabled global module search. Both original tests failed for the expected reason. The retested plans passed. |
| `9c8dc13` | Added downloads to both dashboard workflows. The local server reconstructs results from strict configuration inputs and checks both review IDs before returning a ZIP. | API tests compared the returned ZIP bytes with the packager output and checked changed IDs, extra fields and cross-origin requests. The Chromium flow downloaded both ZIPs, including a custom 90-second rollback review. |

## Recorded demo runs

Each row below is a fresh verification of the extracted input. The comparison command returned 0 for each pair because all IDs and verdicts matched. The regression test returns 1 on a blocked or incomplete plan. This distinction prevents a successful demonstration from approving a failed migration.

| Plan | Review ID | Result | Mismatches | Direct replay exit |
|---|---|---|---:|---:|
| Rollback at 75 s | `15fa5e39618e781ab4f3` | BLOCKED | 29 of 600 | 2 |
| Rollback at 93 s | `f9aa961c2c3abd75818a` | READY | 0 of 600 | 0 |
| Retirement at 900 s | `0042ab38006c845d6b6c` | BLOCKED | 60 of 127 | 2 |
| Retirement at 959 s | `18788b84048096d93819` | READY | 0 of 127 | 0 |

The rollback failure was a missing verification key. The first mismatched history fetched at 46 s with zero delay. The retirement failure was an excluded outgoing algorithm, starting with the session issued at 1 s. The 60 failed checks include a second probe of the last valid session. There were 59 lost sessions.

The two sample ZIPs downloaded from the running dashboard API had the following local measurements. Regenerate them with `npm run rollback` and `npm run retirement`. Archive bytes can change with the runner or compressor. Generated archives, extracted dependencies and raw reports stay out of Git.

| ZIP | Bytes | SHA-256 |
|---|---:|---|
| Rollback | 304682 | `a8c74becc3e96182befb536cf949cca2fa412ec0bc68200d1d1ea1758558d4e5` |
| Retirement | 304960 | `d7a5b2e438bf2c4038662c6edc32d8ef1ec18f71f24e81b6a83a5f41f06abf97` |

## Validation and corrections

- A fresh install from the original npm lockfile and populated local cache supplied the reference runtime file digests. The ZIP contains 48 jose 6.3.1 files and 99 zod 4.6.7 files including MIT notices. The [runtime selection](../src/portable/vendor.mjs) checks versions and pins the sorted list of filenames and file hashes. Dependency updates require reviewing that selection and refreshing its pins. The original lockfile remains an input to review identities.
- The Windows isolation tests used the system tar utility. The non-Windows branch uses unzip. A second extraction with PowerShell Expand-Archive also worked for both downloaded ZIPs. No package installation was performed inside the extracted folders. The runner uses relative module locations and can compare the archived plans from another working directory.
- A manual PowerShell check initially truncated the submitted run with `Select-Object -First 2` and failed its exit-code assertion. Removing the output filter and reading the native exit immediately after each invocation established 2 for both submissions and 0 for both retests. Separate copies of the submitted plans with spaces in their filenames also returned 2.
- An incomplete review omitted the retest and returned 3. Altering the owner contract or a bundled dependency stopped verification. A proposal containing an expected outcome was rejected. The check against the package manifest detects accidental changes. The manifest is unsigned and cannot establish who sent the archive.
- `npm test` passed 27 of 27. A separate `node --test test/demo.test.mjs` run passed the five original tests included in that total. ML-DSA-44 returned REVIEW with exit 0. ML-DSA-65 returned BLOCKED with HTTP 431 and exit 2. The [browser script](dashboard.browser.mjs) passed with no console errors.

## Limits

Use the exact recorded Node version and permit local loopback listeners. The verifier runs synthetic HTTP requests and real signature checks under a controlled clock. Rollback delivery and retirement timing remain modeled. The extraction and execution checks ran on Windows, without a separate network-isolation sandbox. Other operating systems and hosted CI remain unverified. This milestone adds no staging, deployment, MCP writes, public release or submission.
