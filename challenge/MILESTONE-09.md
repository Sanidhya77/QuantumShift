# Milestone 09 · Extended comparative evaluation

21 December 2026 · Windows · Node 24.13.0 · JOSE 6.3.1 · [Frozen protocol](../evaluation/extended/PROTOCOL.md) · [Scorecard](extended-results.json) · [Tests](../test/extended.test.mjs)

**The strongest rule for each scenario tied replay.** A maintainer who knows the exact consumer schedule can predict every timing verdict in this benchmark. QuantumShift adds a record of the requests that failed, the reason for each failure and a retest of the change under the same requirements. The evidence does not support a claim of superior prediction accuracy.

## Compare one group at a time

Each pair below gives the number of decisions that matched the reference and the number evaluated. Counts include correct abstentions. The 324 requests and the 22 rollback plans measure different things. No combined accuracy is meaningful.

| Group | Simpler check | Stronger check | QuantumShift |
|---|---|---|---:|
| Q2 · 20 retirement plans | First expiry 12/20 | Last expiry with revocation policy 20/20 | 20/20 |
| Q3 · 324 archived login shapes | Serialized headers and cookie limit 323/324 | Node parser count 324/324 | 324/324 |
| Q3 · 27 deep URL boundaries | Serialized headers and cookie limit 9/27 | Node parser count 27/27 | 27/27 |
| Q4 · 3 snapshot scenarios | Key name 1/3, public material 2/3 | Prepublication in the original snapshot 3/3 | 3/3 |
| Q5/Q6 · 22 rollback plans | Per-layer checklist 14/22 | Consumer schedule 22/22 | 22/22 |
| Q8 · 20 frozen proposals | Per-layer checklist 12/20 | Consumer schedule 20/20 | 20/20 |

### When would the checklist approve the wrong plan?

In the 75-second rollback, the startup consumer passed. Of 75 immediate first reads, seconds 46 through 58 led to a denial. At second 50 the intermediary returned AB. The resolver still held AB at 75 s and made zero new lookups. The historical [trace](../research/rollback/evidence.csv) records recovery at 80 s for that consumer. This run independently checked the first snapshot, status, reason, lookup count and retained keys for every first read at both the 75 and 90 s leads. The 150 checks agreed. No new elapsed retry was inferred from the controlled clock.

| Timing method | Matched / 22 | Missed blocks / 8 | Incorrect blocks / 14 |
|---|---:|---:|---:|
| Fresh and startup subset | 14 | 8 | 0 |
| Per-layer checklist | 14 | 8 | 0 |
| Sum of lifetimes, 120 s | 10 | 0 | 12 |
| Estimate without delay | 17 | 2 | 3 |
| Estimate with maximum delay | 12 | 0 | 10 |
| Schedule-aware formula | 22 | 0 | 0 |
| Replay | 22 | 0 | 0 |

The last stale response left at 58 s. With a delivery delay of d seconds the cooldown begins at 58 + d. The earliest passing second in this grid is 88 + d. For every tested maximum delay from zero to four seconds, a proposal one second earlier missed exactly one restored login. Both the boundary and its next second passed. The 22 submissions covered 2,808 warm histories, with 49 denied valid requests and zero unexpected grants. No timing input was missing in this group.

### Other decisions

- **Retirement.** Six plans passed, twelve blocked and two missing lifetimes remained incomplete. The first-expiry rule missed eight blocks. Waiting an extra second beyond the last expiry incorrectly blocked two valid plans. Across the early cutoffs, 236 losses at cutoff plus eight repeated final-valid-second probes gave 244 denied requests. Two deliberately late revocations allowed an outgoing session at the switch, one in each direction. Both plans were blocked. These two grants occurred in the synthetic delayed-revocation comparisons, separately from the Q7 decision stubs.
- **Transport.** Seven of the 324 archived shapes hit HTTP 431 before authentication. The header estimate missed the dual-carriage, 32-character UTF-8 profile at the deep URL. At 8,000 bytes the serialized headers totaled 7,961 bytes, while the parser counted 8,030 with the URL. The 27 additional cases tested one byte below, exactly at and one byte above the archived count for each of nine profiles. All 18 requests at or below the required capacity were refused. All nine with one byte to spare passed. The boundary labels were derived from the parser rule. This checks its implementation against HTTP. It is not an independent discovery sample. Expiry and wrong-audience probes passed in all 45 batches, outside the scored login rows.
- **Key identity.** The old ID remained published in all three fixtures. Reusing the ID with different material caused five denied logins. Keeping the same material passed. Rotation preserved both keys in the new snapshot, yet the cached consumer denied one login from the new signer. The strict gate uses the known layout of this three-case fixture. It makes no general claim about key rotation. Only valid logins were scored here and in the HTTP groups, so grant counts are inapplicable.
- **Q8.** The [original scorecard](q8-results.json) matched in full, including eight READY, ten BLOCKED, two INCOMPLETE, 23 denied valid requests and zero unexpected grants across 1,552 histories. These are reused cases. The proposed correction that remained blocked at 42 s stays visible.

## Assistance

| Group | Proposed | Passed | Still blocked | Unnecessary edits | Extra seconds across successful edits |
|---|---:|---:|---:|---:|---:|
| Retirement | 6 | 6 | 0 | 0 | 0 |
| Timing grid | 8 | 8 | 0 | 0 | 16 |
| Frozen Q8 | 7 | 6 | 1 | 0 | 55 |

The eight successful timing edits each waited two seconds beyond the first passing second. Their 1,034 retested histories had no unexpected decisions. Q8 had 601 retested histories and one remaining denial. All feasible later timing corrections succeeded. No ready or incomplete plan received an edit. Transport and key identity are diagnostics only.

**Next experiment.** Try the earliest feasible second under the stated warm horizon and delivery bounds. Keep the owner's deadline and all controls fixed. Replay the whole candidate before accepting a proposal. Preserve the current assistant as a comparison and use fresh cases for any later generalization claim. This milestone leaves the product unchanged.

## Reproduction and Codex evidence

The user requested extended comparison with challenge documentation and Git history. Codex reviewed [the plan](../BUILD_PLAN.md), fixed the [case selection](../evaluation/extended/plan.json) at `21a130a` before the first comparison, then implemented the [runner](../evaluation/extended/run.mjs), [measurement](../evaluation/extended/measure.mjs), [references](../evaluation/extended/reference.mjs), tests and public scorecard in `df45d46`. Exact model and effort were unrecorded when this was written. On 25 December both were read from [Codex’s own records](codex-usage.json): gpt-6.3-astra, effort high. This was an internal comparison built with knowledge of earlier results.

Use Node 24.13.0 with the checked-in lockfile. Run `npm run evaluate:extended -- --recorded` to check and display the saved results, or `npm run evaluate:extended` for new local measurements. Use `npm run --silent evaluate:extended -- --json` for JSON. The [recorded check](../evaluation/extended/recorded.mjs) recomputes expected counts from reference cases and checks proposed times. It cannot attest to a new execution. The scorecard lists the timing, retirement and identity decisions, divergent transport predictions and Q8 totals. The separate Q8 file holds the frozen per-case results.

| Seconds | Setup | Retirement | HTTP matrix | HTTP boundaries | Snapshots | Timing | Q8 |
|---|---:|---:|---:|---:|---:|---:|---:|
| First run | 0.961 | 10.357 | 4.166 | 5.625 | 0.025 | 59.034 | 40.901 |
| Repeat | 0.634 | 12.255 | 3.973 | 6.087 | 0.029 | 53.857 | 37.052 |

Both live runs produced identical parsed scorecards with fresh ephemeral keys. Times cover reference loading and dynamic imports during setup, then sequential group execution, applicable retests and scoring. They exclude dependency installation, process startup, upstream suites and report formatting. Rules using shared evidence have no separately measured execution cost. Node emitted experimental ML-DSA warnings.

The first attempt to format the scorecard failed because PowerShell quoting broke a regular expression. The missing file caused one of six new tests to fail. Codex corrected the formatter, verified the saved JSON against the original run and reran all six tests successfully. The full `npm test` suite passed 54 of 54 with zero skips before and after adding the final input-digest checks. The recorded mode also passed. No raw reports, tokens, user paths or private inputs are required.

### Separate upstream control

Codex checked the two existing temporary [Moltworker fixtures](../research/moltworker/README.md) at commit `7b00c1d7292190f2327e93bdcc7a0eabb0a26123`. Only the candidate's package metadata and lockfile differed to select JOSE 6.3.1. Running the existing `npm test` under UTC passed 83 of 83 with JOSE 6.1.3 and 83 of 83 with 6.3.1. Vitest reported 2.24 s and 1.51 s respectively. These suites accept no arbitrary schedule and receive no per-plan score. The [archive checker](../research/rollback/verify.mjs) also reproduced all 225 historical rows from the saved research outputs. That was an archive check. No new upstream migration cases ran.

The local comparison uses synthetic sessions, fixed key snapshots, a controlled clock and loopback HTTP where applicable. Existing elapsed evidence is documented in [Milestone 05](MILESTONE-05.md). No live service, external product, current upstream release or production incidence was evaluated.
