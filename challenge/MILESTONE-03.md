# Milestone 03 · When can the outgoing signer retire?

19 December 2026 · Windows · Node 24.13.0 · jose 6.3.1 · Codex gpt-6.3-astra, effort high, [from Codex’s own records](codex-usage.json)

[Run locally](../README.md#check-key-retirement) · [Screenshot](retirement.png) · [Measured results](retirement-results.json) · [Comparison script](retirement-matrix.mjs)

## Decision and implementation

The owner asked Codex to continue the build plan and maintain Git history and challenge evidence. The prior rollback work covered Q5 and the controlled Q6 case. Its expiry probes left both algorithms enabled. Codex chose the remaining Q2 case from the [issuance study](../research/verification-first.md) and added clean-plan controls. No new owner policy was inferred for a real service.

| Commit | Work and evidence |
|---|---|
| `a301c61` | Wrote acceptance tests first. The first test invocation could not import the unimplemented module. Added separate owner and proposal schemas, an independent expected decision for every request, a loopback verifier, and a bounded timing suggestion. The four focused tests then passed. |
| `b1fc761` | Added CLI example and custom reviews, JSON, Markdown and a regression export. The exported test failed against the early plan for the expected algorithm rejection and passed against the corrected plan. A successful retest leaves the submitted plan blocked. |
| `1c4f11a` | Added a dashboard dialog, local API endpoint and browser coverage. A review of the first display showed that session losses alone omit repeated probes and unexpected grants. The final view gives a separate failed-check count and reports unexpected grants for immediate revocation. |

The project skill informed the local preview boundary. The existing read-only MCP tools are unchanged. No policies were staged or deployed.

## What the replay measured

The forward fixture issues one RS256 session per second from 0 through 59. The rollback fixture separately issues ML-DSA-44 sessions from 60 through 119. Each has a 900 s lifetime. For the comparison, deadlines are 960 and 1,020 s respectively. Each request passes through a local HTTP listener and JOSE. A matching subject and role are required for a 204 response. The adapter compares each outgoing session against a separate overlap control using the same signed session. No token or key material is returned in the evidence.

| Forward cutoff | Rollback cutoff | Valid sessions lost per branch | Already expired | Failed checks per branch | Result |
|---:|---:|---:|---:|---:|---|
| 900 s | 960 s | 59 | 1 | 60 of 127 | Blocked |
| 930 s | 990 s | 29 | 31 | 30 of 127 | Blocked |
| 959 s | 1,019 s | 0 | 60 | 0 of 127 | Ready |
| 960 s | 1,020 s | 0 | 60 | 0 of 127 | Ready |

In the forward run at 900 s, the first expired token was issued at 0 s. The first still-valid session lost was issued at 1 s. The last session was tested again at 958 s, accounting for the extra mismatch. That request went from HTTP 401 to 204 after moving retirement to 959 s. At 959 s the overlap control reported expiration, while the new policy rejected the outgoing algorithm. Each rejection returned HTTP 401 for its expected reason.

The replay tested 60 cutoff requests, 60 overlap controls and seven additional probes per submitted plan. Planned corrections changed only the cutoff and reran all checks with fresh keys. Correct schedules received no suggestions. A conflicting deadline withheld the suggestion. Unknown timing prevented a ready decision. In the immediate revocation control, a one-second delay allowed the outgoing session at the switch. The verifier reported an unexpected grant and offered no extension.

## Comparison and limits

Run `node challenge/retirement-matrix.mjs` to print the eight summaries. A rule using the first expiry cleared all eight schedules and missed four blocks. The last-issuance-plus-lifetime rule agreed on all eight, including the four successful schedules. These are known development cases. The comparison establishes no detection advantage over the stronger rule. It demonstrates which requests changed, what the verifier returned and how to retain a failing test.

The fixtures assume one signer per algorithm, an exact last issuance, a controlled clock, zero tolerance, immediate algorithm removal and no key cache. Revocation is a modeled policy at the switch. The test does not measure propagation or real account impact. Production applications, standalone test packaging, a blind evaluation and hosted CI remain unverified. Node flags ML-DSA Web Crypto as experimental.

## Verification record

- `npm test` passed 23 of 23 tests. The separate `node --test test/demo.test.mjs` run passed the five original tests included in that total. ML-DSA-44 returned REVIEW and exit 0. ML-DSA-65 returned BLOCKED and exit 2 with the expected HTTP 431.
- [Browser check](dashboard.browser.mjs) passed in Chromium headless shell. It checked the retirement dialog at 1,440 and 360 pixels, evidence export, loading and verifying a correction, a deadline conflict, late revocation and the existing rollback flow. [Browser setup](MILESTONE-02.md#verification) is unchanged.
- A fresh local clone of `1c4f11a` installed 96 packages via `npm ci --ignore-scripts --no-fund --no-audit --offline` using the populated npm cache. The four retirement tests passed and the demo reproduced submitted ID `0042ab38006c845d6b6c` and corrected ID `18788b84048096d93819`. The running dashboard API returned the same IDs. The regression export still needs the project's runner.
