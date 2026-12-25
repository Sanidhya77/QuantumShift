# Milestone 08 · Q7 policy integrity

21 December 2026 · Windows · Node 24.13.0 · JOSE 6.3.1 · [Policy checker](../src/policy.mjs) · [Reproducible tests](../test/policy.test.mjs)

**All 28 required rejection checks across six reviews returned HTTP 401 for the expected reason.** The three submitted schedules still blocked valid sessions. Each timing correction preserved the required rejections and restored continuity in its own fixture.

## What changed

The user asked Codex to implement Q7, preserve local Git history and document the challenge work. The model setting and reasoning effort were unrecorded when this was written. On 25 December both were read from [Codex’s own records](codex-usage.json): gpt-6.3-astra, effort high. Starting at `6314312`, Codex reviewed the existing checks, implemented the shared policy checker and added the evaluation in `afd40d0`. Commit `b7371de` exposes the results and adds integration assertions.

- The earlier rollback gate counted warm histories and total rows. Replacing one consumer with a duplicate could preserve both counts. Each required observation now has a request identity that includes time, cohort and fetch history for rollback, or issuance time and control status for retirement. The independent expectation wins over any supplied by an observation.
- Issuer and audience share a JOSE rejection code. Both [rollback](../src/worker.mjs) and [retirement](../src/retirement-replay.mjs) record the symbolic failed claim. Each valid acceptance requires a matching synthetic identity. A wrong reason or an HTTP 431 refusal fails the check. Missing evidence prevents READY. Observed violations still take precedence over incomplete coverage.
- Retirement now checks wrong issuer and altered signature alongside the existing wrong audience and expiry checks. The outgoing key is deliberately allowed for the expiry control, so an algorithm exclusion cannot accidentally count as an expiry rejection. The separate at-expiry probe exercises the actual plan.
- The policy module is included in review IDs and offline regression ZIPs. Reverify after upgrading. IDs identify results and provide no proof of authorization. The MCP tools remain read-only. Staging tests use disposable fixtures. No deployment, live issuer, user keys or external traffic are part of this evaluation.

## Measured controls

Run `npm run evaluate:q7` after installing from the lockfile. The command prints case IDs and totals. The table shows six distinct reviews, excluding repeat executions. Each pair uses the same owner requirements. Only the proposed second changes.

| Review | Second | ID | Controls passed | Unexpected denials | Verdict |
|---|---:|---|---:|---:|---|
| Restored login | 75 | `d58545dd0bac2f27ced9` | 6/6 | 29 | BLOCKED |
| Retest | 93 | `a73fcdaac86ede5aa14a` | 6/6 | 0 | READY |
| Forward retirement | 900 | `0db76f6be7f13938b7c1` | 4/4 | 60 | BLOCKED |
| Retest | 959 | `d8d5d43131f7edea4872` | 4/4 | 0 | READY |
| Rollback retirement | 960 | `36d17d08199a67644060` | 4/4 | 60 | BLOCKED |
| Retest | 1019 | `8ab9403b970f11405514` | 4/4 | 0 | READY |

All six reviews had zero unexpected grants and complete evidence. Each early retirement lost 59 of 60 sessions at cutoff plus one final-valid-second probe. That yields 60 denied requests, with one session observed twice. The counts describe synthetic requests and cannot estimate affected users.

| Required rejection | Observed evidence | Count |
|---|---|---:|
| Wrong issuer | `ERR_JWT_CLAIM_VALIDATION_FAILED` on `iss` | 6 |
| Wrong audience | `ERR_JWT_CLAIM_VALIDATION_FAILED` on `aud` | 6 |
| Changed signature | `ERR_JWS_SIGNATURE_VERIFICATION_FAILED` | 6 |
| Expired session | `ERR_JWT_EXPIRED` on `exp` | 10 |

Rollback checks expiry for prior, active and restored sessions. Retirement contributes one outgoing expiry control per review. There are 600 total checks per rollback and 129 per retirement. The timing model uses controlled seconds, zero leeway, simulated cache delivery for restored login and immediate algorithm decisions for retirement. Negative controls run on the reference paths. These results cannot establish the behavior of external deployments or every consumer implementation.

## Deliberately incorrect decisions and incomplete evidence

Only the [test stub](../test/policy.test.mjs) substitutes incorrect observations. It operates on copies after a completed local review. No input field, adapter switch or agent tool enables this behavior.

- Substituting an acceptance for each of the four rejection types separately produced BLOCKED and one unexpected grant per case. The suggestion helper declined to change timing.
- An audience rejection in place of issuer, an expiry rejection in place of issuer, and a transport refusal all failed. A denial by itself cannot establish the required reason.
- Removing each of six timing or coverage bounds produced INCOMPLETE without a proposal. A known missed deadline still blocked when delivery was unknown.
- Ten missing, inconsistent or substituted evidence cases stayed INCOMPLETE. A grant with an omitted expiry probe remained BLOCKED with the gap recorded.

## Verification and challenge use

- `npm test` passed 48 of 48 including both isolated ZIP replays, stale review checks, malformed inputs and redaction checks. The separate `node --test test/demo.test.mjs` run passed five of five. Node emitted its experimental ML-DSA warning.
- The two campus audit samples returned REVIEW for ML-DSA-44 (exit 0) and the expected HTTP 431 candidate block for ML-DSA-65 (exit 2). No change to original audit approval rules.
- `npm run --silent evaluate:q8 -- --json` matched every row and total in the [frozen Q8 scorecard](q8-results.json) after parsing. No Q8 cases, labels or suggestion rules changed.
- Local headless Chrome checked **Checks → Policy controls** on both submitted and retested rollback plans, verified six HTTP 401 rows each, and checked the retirement comparison. The rollback view fit 1440 px and 390 px widths. After a final adjustment to label an incomplete retest, the browser flow passed again. The incomplete retest branch was not forced in the browser.

For a short demo, show the 75-second block and the six correct rejections side by side. Switch to the 93-second retest. The valid logins recover while all six rejections remain intact.
