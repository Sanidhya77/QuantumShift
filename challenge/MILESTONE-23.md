# Milestone 23 · Prepare the 0.1.0 release text

29 December 2026 · Codex · [gpt-6.3-astra, high](codex-usage.json) · release drafts in `fecb329`

The owner selected the [planned release preparation](../design/CODEX_TASKS.md) and asked to keep the challenge record and local Git history current. The plan calls for a changelog and a two-minute script. Both draw their product and research claims from the [README](../README.md) and [evidence pack](EVIDENCE-PACK.md).

## Editorial decisions

- I marked [0.1.0](../CHANGELOG.md) unreleased. No tag, release, push, recording or deployment was made.
- The December 2024 comparison had 12 failures among 27 integrations. Two of those 12 failed only with the new key first. The December 2026 comparison had four failures, one sensitive to order. Both drafts keep the snapshots separate.
- The [walkthrough](WALKTHROUGH.md) follows one failure through the report, updated sample and plan test. It ends with the project's own false pass and the role of regression tests. The proposed schedule and the two comparisons stay distinct.
- The script has five consecutive cues from 0:00 to 2:00 and 208 spoken words. At an assumed 130 words per minute that leaves about 24 seconds for pauses. The presenter can speak while the checks run. These are pacing estimates. No narrated take was timed.

## Rehearsal

I used Chromium with the bundled synthetic samples. One run against the live site took 5.7 seconds to load before the first cue. The first check took 11.8 seconds, the report 1.2 seconds, the updated sample 15.5 seconds and the switch step 11.1 seconds. These timings describe one run and exclude presenter pauses.

The first local rehearsal timed out waiting for the switch. I had launched the browser test through standard input with `node --input-type=module`. Calling the plan worker in that mode reproduced `ERR_INPUT_TYPE_NOT_ALLOWED`. I reran from a normal script file with the local server on disposable ports. The plan request returned HTTP 200. Node printed its experimental ML-DSA warning.

Both completed rehearsals showed **Not ready**, then **Ready**. With the preset times the proposed schedule refused zero logins. The two comparison schedules refused 54 and 624. Those counts describe the model runs only. The drafts do not promise fixed counts.

## Link checks

I checked all 11 link occurrences in the two drafts. Eight pointed to tracked files, including five README heading links. The three hosted links used two routes, both exercised in the live rehearsal. I linked the drafts from the README and evidence pack.

## Verification

PowerShell ran `npm test` with Node 24.13.0. All 171 tests passed in 108.2 seconds, with no failures, cancellations or skips. The usage export was refreshed during the active request, so the draft commit remains in `otherCommits` until an export can see the completed interval.
