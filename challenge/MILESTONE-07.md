# Milestone 07 · Q8 rollback evaluation

21 December 2026 · Windows · Node 24.13.0 · JOSE 6.3.1 · [Protocol](../evaluation/q8/PROTOCOL.md) · [Scores by plan](q8-results.json)

**A formula that accounts for the consumer schedule tied full replay on all 20 proposals.** The evidence supports using QuantumShift to show which requests failed and to verify a suggested change. It gives no accuracy advantage over that formula in this fixture.

## What was frozen

The user requested Q8 with Codex challenge documentation and local history. Codex reviewed the earlier [mistaken boundary label](MILESTONE-01.md), chose fresh profiles and wrote a standalone countdown model. Starting from `467111e`, commit `010302c` fixed the [inputs](../evaluation/q8/profiles.json), [expected results](../evaluation/q8/labels.json), [reference](../evaluation/q8/reference.mjs) and comparison protocol before any new case ran through QuantumShift. Commit `8343f08` adds the scorer, tests and scorecard. No changes to the verifier, assistance rules or sample plans. Exact model and effort were unrecorded when this was written. On 25 December both were read from [Codex’s own records](codex-usage.json): gpt-6.3-astra, effort high.

The reference reconstructs snapshot selection from arrival times. Replay sends requests in order of initial read and lets JOSE decide when to fetch again. Codex authored both the evaluation and prior project work with knowledge of the adapter. Calculation was independent of the runtime. Labeling was neither external nor blind. These cases are now regression data. Future evidence of generalization needs new cases.

## Submitted proposals

There were eight READY, ten BLOCKED and two INCOMPLETE labels. Of the ten blocks, eight involved a denied restored login and two exceeded the owner's deadline with successful logins. The two incomplete plans lacked a cooldown or required warming after rollback. Both stayed visible and ran zero requests. They count toward agreement, outside the binary error columns. No plans were dropped.

| Method | Agreed / 20 | Missed blocks / 10 | Incorrect blocks / 8 | Incomplete |
|---|---:|---:|---:|---:|
| Fresh and startup subset | 12 | 8 | 0 | 2 |
| Subset and per-layer checklist | 12 | 8 | 0 | 2 |
| Sum of cache lifetimes | 14 | 2 | 4 | 2 |
| Estimate without delivery delay | 14 | 4 | 2 | 2 |
| Estimate with maximum delay | 15 | 0 | 5 | 2 |
| Formula with warm schedule | 20 | 0 | 0 | 2 |
| Full replay | 20 | 0 | 0 | 2 |

One run covered 1,552 warmed histories and 6,424 HTTP checks on original proposals. There were 23 valid restored logins denied and zero unexpected grants. Every denied history matched the frozen send time and delay. Each retained AB and returned HTTP 401 without another lookup. No transport or invalid-session control disagreed. Counts are fixture observations, with no estimate of user incidence.

For example, in `cooldown-52` the last stale snapshot left at 35 s and arrived at 39 s. The 14 s cooldown still had one second left at rollback. The login failed at 52 s. The adjacent 53 s proposal passed every history. Fresh and startup checks passed both schedules. The schedule formula also distinguished them.

## Assistance measured separately

| Submitted seconds by profile | First allowed pass | Assistant retests | Extra wait per successful edit |
|---|---:|---|---:|
| cooldown 51, 52 | 53 | Both passed at 55 | 2 s |
| expiry 42 | 43 | Passed at 44 | 1 s |
| early 48, 50 | 51 | Both passed at 75 | 24 s |
| tight 40, 42 | None by 42 | 40 moved to 42 and still failed. No edit at 42. | — |
| instant 40 | 41 | Passed at 43 | 2 s |

Seven retests covered 601 warmed histories and 2,488 HTTP checks with zero unexpected grants. Six passed. In the failed retest a snapshot selected at 22 s arrived at 26 s. Neither 17 s timer had elapsed at the owner's 42 s limit. One valid login still failed. No later permitted second remained. No edits were proposed on ready, incomplete or policy-only cases.

All six feasible later corrections passed, with 55 extra seconds summed across the six proposals. The two early schedules account for 48 of those seconds. Warming ends at 26 s and the earlier timer runs for 25 s. The assistant uses the full intermediary lifetime and delay allowance. A future change could use the actual end of warming to try an earlier retest while preserving the owner's deadline. Leave the measured behavior intact for this milestone.

## Reproduce and interpret

Use the lockfile and run `npm run evaluate:q8`. For JSON use `node evaluation/q8/run.mjs --json`. The [scorer](../evaluation/q8/score.mjs) checks file digests, recomputes labels and checks individual replay rows. The [runner](../evaluation/q8/run.mjs) prints timings separately. Only the compact scorecard is tracked. No tokens, keys, local reports or private papers are needed.

| Measured seconds | Setup | Original reviews | Assistance including retests | Scoring |
|---|---:|---:|---:|---:|
| First | 0.620 | 29.382 | 11.675 | 0.021 |
| Repeat | 0.352 | 27.187 | 10.327 | 0.027 |

Setup includes freeze checks and runtime imports, excluding dependency installation and Node startup. Scoring includes baseline calculations. Startup checks reuse replay rows. Separate run times for those subsets would be misleading. The repeat added event and installation time checks and used new ephemeral keys. All 20 scored rows and totals were identical after parsing JSON. Repeated cases and candidate retests do not enlarge the 20-plan sample.

The campus suite accepts no schedule input. It ran separately as a regression control. The original upstream application, real network delays and other adapters were outside Q8. The timing assumptions use a controlled clock, whole seconds, one initial delayed response and the listed consumer histories. Node reported experimental ML-DSA support. No deployment or policy change was made.

## Regression checks and correction

- The first `npm test` run passed 40 of 41. The new comparison test counted 18 separate JavaScript objects as distinct complete profiles. Codex changed the test to group by policy values. The five complete profiles cover 100 integer timing points in the formula versus countdown check. These are additional calculations only. No frozen input, label or measured result changed.
- `node --test test/q8.test.mjs` passed all five [Q8 tests](../test/q8.test.mjs) after the correction. The full `npm test` repeat passed all 41 tests with zero skips.
- `node --test test/demo.test.mjs` passed all five campus tests. `node cli.mjs audit ML-DSA-44` returned REVIEW with exit 0. `node cli.mjs audit ML-DSA-65` returned the expected candidate HTTP 431 block with exit 2. Deliberately failing comparisons remain separate.
