# Q8 · Frozen rollback evaluation, 21 December 2026

Starting implementation `3c4c9cd`. Commit this protocol, [inputs](profiles.json), [labels](labels.json) and [reference calculation](reference.mjs) before passing any of these inputs to verify or suggest. Keep the production code unchanged throughout measurement. Retain the mistaken [earlier evaluation](../../test/fixtures/evaluation.json) separately. No Q8 case belongs in the repair examples.

Codex authored these synthetic cases after reading the adapter and earlier experiments. Independence means a separate calculation with no JOSE, verifier, suggestion or test imports. The author knows the design. This is neither a blinded external assessment nor a random sample. After this run, treat the set as regression data.

## Schedule and labels

Take the [rollback experiment](../../research/rollback/plan.md) and [delivery extension](../../research/rollback/in-flight-plan.md) as the behavioral specification. One unit is a unique profile and submitted second. Use every listed plan once per run. Five complete profiles isolate cooldown first, local expiry first, an early end to warming, equal timers with a tight deadline and immediate delivery. Two more require abstention. Include boundaries, passing neighbors and late proposals. Every deadline is inclusive and fixes the maximum allowed overlap after publication.

The intermediary fills with AB at −1. C appears at 0. The first ABC snapshot is available at −1 plus intermediary lifetime I. A snapshot chosen earlier stays AB in flight. For each listed delay d and each installation second from d through the warm horizon W inclusive, reconstruct the send time by subtracting d. On AB installation start both countdowns, local lifetime R and retry cooldown C (seconds). The first timer to reach zero permits a new lookup, including equality. All tested rollbacks are at or after I, so a new lookup returns ABC. No further delivery penalty. Other valid sessions must continue, invalid sessions and expiry must be denied. The adapter uses synthetic credentials, fixed transport capacity and controlled seconds.

Record each predicted restored-login denial as [send second, delay]. A denial means HTTP 401, AB retained, no new lookup and a missing key. Deadline violations independently block. Missing cooldown or warming beyond the submitted second yields INCOMPLETE here. Exclude only these two from binary rates and count their verdicts and edits separately. A first allowed pass is the earliest passing integer in [max(I,W), deadline], or null when none exists. For a changed time, apply the same reference calculation to the unchanged owner contract and compare the retest separately.

## Comparisons fixed before replay

All timing rules share the deadline and incomplete gates. Measure the following on the same inputs.

- Fresh and startup checks use the adapter's fresh rows plus the zero-delay consumer at second 0. This is a subset of replay. The original campus suite accepts no schedule parameter and runs separately as a regression control. The original upstream application and its −1 consumer are outside Q8.
- The per-layer checklist adds a strict lead greater than each of I, R and C to those checks.
- The sum rule requires at least I + R. The undelayed estimate requires at least I + min(R,C). The delay-aware estimate adds the largest listed d to the latter.
- Give a schedule-aware formula its own score. The latest stale send is I − 2 on this integer grid. For each delay take the earlier of W and I − 2 + d. The maximum of those installation times plus min(R,C) is sufficient, equality included. All profiles with complete inputs have a stale send at 0 for every delay.
- Full replay uses the unmodified adapter. Compare verdict, exact history coverage, denial set, deadline and controls. Run the unmodified assistant on every submitted review. Count unnecessary edits, blocked retests, omitted feasible later corrections, and delay beyond the first allowed pass. A proposed time must be later and within the same contract.

Report missed blocks, incorrect blocks, incomplete outcomes, observed unexpected grants and denials. Count proposals separately from original plans. Record setup and run time, and distinguish repeated measurements. Static checks predict plan decisions only. Do not attribute HTTP traffic or independent runtime to a subset of replay. Preserve disagreements and report ties. No changes to a real deployment, latency distribution claims, or inference about other consumers.
