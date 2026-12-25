# Milestone 05 · Can delayed key delivery change the rollback decision?

19 December 2026 · Windows · Node 24.13.0 · jose 6.3.1 · Codex gpt-6.3-astra, effort high, [from Codex’s own records](codex-usage.json)

**Yes, in this fixture.** A resolver that received a delayed public key response rejected the new backup signer at 90 s. The same token succeeded at 94 s. A separate delayed resolver first tested at 93 s accepted a newly signed session in both instrumented trials.

## Reproduce the comparison

Run `npm run reconfirm` for a new local trial and both controlled reviews. The last timed request is at 94 s. Run `npm run reconfirm -- --recorded` for a shorter demonstration using the first saved instrumented trace. The output identifies the source. Use `node research/rollback/reconfirm.mjs --json` for structured output. The [original experiment](../research/rollback/wall-clock.mjs) remains available via `node research/rollback/wall-clock.mjs --in-flight`.

**REPRODUCED** means the predicted outcomes matched, including the original block. A changed result during a qualifying trial gives **DIFFERENT**. Missing measurements, failed timing conditions or a missed schedule give **INCONCLUSIVE**. The dashboard and CLI keep their independent review verdicts.

## Evidence and Git history

The owner asked Codex to reconfirm Q6 with actual elapsed time. The [prior trace](../research/rollback/in-flight.json) and original script were preserved. These are replications of a known scenario. The controlled model informed the choice of 93 s.

| Commit | Codex work and decision |
|---|---|
| `77f8472` | Recorded the [extended protocol](../research/rollback/reconfirmation-plan.md) before the instrumented trials. The unchanged repeat had already started under the [original plan](../research/rollback/in-flight-plan.md) at `fb8cd44`. |
| `f1bc2d3` | Retained the [unchanged repeat](../research/rollback/repeated-in-flight.json). Added [instrumentation](../research/rollback/observe.mjs) to distinguish response selection, server release, library installation and completion. Captured [instrumented trial 1](../research/rollback/observed-in-flight.json). |
| `32776fe` | Ran the combined command with fresh keys, retained [instrumented trial 2](../research/rollback/observed-repeat.json), checked four histories against the [controlled worker](../src/worker.mjs) and added [five tests](../test/reconfirmation.test.mjs). |

The full suite passed 32 of 32 tests. The separate original demo run passed its five tests included in that total. ML-DSA-44 returned REVIEW with exit 0. ML-DSA-65 remained BLOCKED with HTTP 431 and exit 2. Both live and recorded comparison commands returned REPRODUCED with exit 0. The tests also exercised incomplete traces, late delivery, clock disagreement and changed decisions.

## Three new real-clock runs

The unchanged repeat matched all eight original decision, key ID and lookup-count rows. It completed the delayed B check at 61.020 s, rejected C at 90.035 s with zero lookups, and accepted the unchanged token on the retry begun at 94.017 s. The completion timestamp includes signature verification. The following trials also measured the cache update directly.

| Event, seconds from modeled publication | Trial 1 | Trial 2 |
|---|---:|---:|
| Intermediary first cached A+B | −0.976 | −0.976 |
| Intermediary entry expires, calculated from 60 s lifetime | 59.024 | 59.024 |
| Selected A+B for the delayed resolver | 58.018 | 58.012 |
| Server released the delayed body | 61.023 | 61.017 |
| Resolver recorded A+B installation | 61.024 | 61.021 |
| Delayed C check began, cooldown active, zero lookups, rejected | 90.038 | 90.030 |
| Remaining cooldown at that check, calculated | 0.986 | 0.991 |
| Separate delayed resolver first checked C, one lookup, accepted | 93.007 | 93.016 |
| Original delayed resolver retried unchanged C, one lookup, accepted | 94.017 | 94.003 |

In both trials the fresh and immediately warmed resolvers accepted C at the 90 s step. The delayed resolver returned `ERR_JWKS_NO_MATCHING_KEY` and still accepted the earlier A and B sessions. The 93 s resolver was warmed in parallel but received no 90 s login. It shared the intermediary, which had refreshed after the fresh consumer's lookup. The retry at 94 s and the separate check at 93 s answer different questions. Neither establishes the earliest possible recovery.

## Controlled versus measured

The comparison matched outcome, symbolic key IDs and lookup count for fresh, immediate and delayed histories at 90 s and the delayed history at 93 s. The controlled worker uses exact integer times and a simulated key service. Only that worker measures login HTTP status. The elapsed trial uses HTTP for key delivery and calls JOSE directly for logins.

| Controlled plan | Review ID | Checks | Verdict |
|---|---|---:|---|
| 90 s | `2b1507bb5b9aa4a1af41` | 1 mismatch in 600 | BLOCKED |
| 93 s | `f9aa961c2c3abd75818a` | 0 mismatches in 600 | READY for review |

**Timing precision.** Scheduling and response events use monotonic elapsed milliseconds. The jose cache exposes its update time in epoch milliseconds. Mapping both to the same origin left end-of-run differences of −1 ms and +3 ms. In trial 2 a few mapped updates appear 2 ms later than verification completion. The recorded values are preserved. The classifier allows 50 ms for clock alignment and 500 ms for schedule variation. The remaining cooldown is an estimate from the observed update and the configured 30 s rule. The library's cooldown flag was also read directly.

**Limits.** All sessions, keys and connections were synthetic and local. The 60 s intermediary and resolver lifetimes, 30 s cooldown, three-second body hold and publication schedule were fixture choices. No production cache, upstream application, or external identity provider was tested. This does not estimate user impact or establish a universally safe wait. Node flags ML-DSA Web Crypto as experimental. No staging, deployment or publication took place.
