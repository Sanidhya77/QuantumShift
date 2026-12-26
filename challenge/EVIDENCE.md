# QuantumShift | Codex evidence tracker

**Judges: start with the [evidence pack](EVIDENCE-PACK.md).** This page is the full log behind it. Commit numbers changed once, before the first upload. [Here is why and the full list](COMMIT-NUMBERS.md).

Working draft for the [build plan](../BUILD_PLAN.md). This is a collection guide and a record of work we can substantiate so far. It is not a completed submission.

**First runnable milestone, 18 December 2026** · [Build and test log](MILESTONE-01.md) · [Measured rollback results](rollback-results.json) · [Run locally](../README.md)

**Dashboard milestone, 19 December 2026** · [Build, critique and validation](MILESTONE-02.md) · [Reference review](REPOSITORIES.md) · [Dashboard screenshot](dashboard.png)

**Key retirement, 19 December 2026** · [Decision log and comparison](MILESTONE-03.md) · [Eight-case results](retirement-results.json) · [Retirement screenshot](retirement.png)

**Independent regression packaging, 19 December 2026** · [Evidence and reproducibility](MILESTONE-04.md) · [Run an exported ZIP](../README.md#replay-a-review-without-the-checkout) · [Isolation tests](../test/portable.test.mjs)

**Elapsed-time Q6 reconfirmation, 19 December 2026** · [Decision log and timings](MILESTONE-05.md) · [Protocol](../research/rollback/reconfirmation-plan.md) · [Comparison tests](../test/reconfirmation.test.mjs)

**Request size and key identity, 19–21 December 2026** · [Results and decisions](MILESTONE-06.md) · [Request size](request-size.png) · [Key identity](key-identity.png)

**Q8 rollback evaluation, 21 December 2026** · [Evaluation and limitations](MILESTONE-07.md) · [Frozen protocol](../evaluation/q8/PROTOCOL.md) · [Scores by plan](q8-results.json)

**Q7 policy integrity, 21 December 2026** · [Measurements and limitations](MILESTONE-08.md) · [Shared policy checks](../src/policy.mjs) · [Measured controls and decision stubs](../test/policy.test.mjs)

**Earliest passing time, 21 December 2026** · [Results and unknowns](MILESTONE-10.md) · [Scorecard](assistance-results.json)

**Extended comparison, 21 December 2026** · [Results, corrections and limitations](MILESTONE-09.md) · [Frozen comparison protocol](../evaluation/extended/PROTOCOL.md) · [Scorecard](extended-results.json)

**Check your own app, 23 December 2026, built with Claude** · [Results, a corrected mistake and limits](MILESTONE-11.md) · [Check screen](site-check.jpg) · [Report](site-fix.jpg) · [Browser tests](site.browser.mjs)

**The lockout story, 23 December 2026, built with Claude** · [What changed, what is real and limits](MILESTONE-12.md) · [Picture](site-story.jpg)

**A site built from two keys, 23 December 2026, built with Claude** · [What changed, references and limits](MILESTONE-13.md) · [Pictures](site-cubes.jpg)

**A plan that tests itself, 24 December 2026, built with Claude** · [What changed, mistakes and limits](MILESTONE-14.md) · [Picture](site-plan-test.jpg) · [Engine](../src/plan/rehearsal.mjs)

**27 login libraries tested, 25 December 2026, built with Claude** · [Results and limits](../research/libraries/README.md) · [What changed](MILESTONE-15.md) · [Picture](site-libraries.jpg)

**Project scan and app settings, 25 December 2026, built with Claude** · [Implementation and prior measurements](MILESTONE-16.md)

**Independent review, 26 December 2026, with Codex** · [Findings, failing tests, decisions and limitations](MILESTONE-17.md). The owner requested a test before each fix, a PowerShell run and local commits only. Commit `9e5f13f` corrected four false Ready cases. Commit `376cfb9` corrected three false Holds cases on custom model schedules. Commit `f959cae` limits local output, rechecks destinations and clears stale reports. Commit `e3b8aed` corrects dependency resolution and confidence labels. After the timing correction in `e2b67fa`, all 11 [browser checks](site.browser.mjs) passed. [Usage record](codex-usage.json)

PowerShell `npm test` passed 153 of 153 tests on Node 24.13.0. The first usage export was taken during the open request. The Milestone 18 refresh attributes all six Milestone 17 commits to the completed request. No live-system lockout, off-computer delivery or private signing key exposure was demonstrated.

**Independent research validation, 26 December 2026, with Codex** · The owner requested a repeat of the compatibility research. [Milestone 18](MILESTONE-18.md) records the decisions, setup failure, corrected run and limits. Codex froze a [six-reader protocol](../research/libraries/validation/PROTOCOL.md) in `1d6aaee`, then implemented and tested it in `191fa45`. Both 72-check runs matched all 12 reader-edition results. The [API review](../research/libraries/validation/METHODS.md) covers all 27 integrations. The [fresh measurements](../research/libraries/validation/observations.json) cover six.

PowerShell `npm test` passed 159 of 159 tests. The [usage export](codex-usage.json) records gpt-6.3-astra at high effort for this request. The two implementation commits appear in `otherCommits` until a subsequent export can see the completed request.

**Four repairs after the review, 26 December 2026, built with Claude** · [What was wrong, the rules and the tests](MILESTONE-19.md). The task was written for Codex at medium effort. Its usage limit had run out, so the owner asked Claude to do it.

## Stage map

The [public challenge brief](https://www.geeksforgeeks.org/build-with-codex-access-code) identifies eight stages from Understand to Automate. The six middle labels below are working categories. Reconcile these labels with the workshop handout and authenticated form before submission. Retain primary artifacts when changing labels.

| Working stage | Useful Codex task | Evidence available now | Still needed for release |
|---|---|---|---|
| Understand | Explain the maintainer's problem and separate user policy from observed behavior. | With Claude: [27 login libraries tested](../research/libraries/README.md). [Research synthesis](../research/full-text-review.md) and [prior art](../research/open-source-opportunities.md) | Public-safe source list with direct links, user story and explicit exclusions. |
| Plan | Compare approaches and decide what would count as failure. | [Decision note](../research/verification-first.md), [build plan](../BUILD_PLAN.md) and [Q8 freeze](../evaluation/q8/PROTOCOL.md) | Use a new holdout for any subsequent blind evaluation. |
| Design | Specify independent expectations, state changes and review boundaries. | [Rollback plan](../research/rollback/plan.md) | Schema, one data-flow diagram, recorded rationale for a read-only integration. |
| Build | Implement a small end-to-end change with tests. | The [worker](../src/worker.mjs), [proposal logic](../src/suggest.mjs), [report](../src/report.mjs) and export have separate implementation commits after the original snapshot. | Obtain maintainer feedback on the workflow. |
| Test | Generate controlled cases and run local, bounded experiments. | [Transport rows](../research/moltworker/evidence.csv), [rollback rows](../research/rollback/evidence.csv), [existing tests](../test/demo.test.mjs) and [Q8 results](q8-results.json) | Hosted CI results and release reproduction on a fresh checkout. |
| Debug and review | Explain discrepancies and challenge a promising fix. | [Initial timing study](../research/rollback/README.md) and [delayed response follow-up](../research/rollback/in-flight.json). With Claude: [three false passes found and fixed](MILESTONE-11.md#the-mistake-this-milestone-made-and-corrected) | One actual review finding, human decision, correction and re-test linked to commits. |
| Ship | Check release packaging and instructions from a clean environment. | [Prototype instructions](../README.md) only | Public repo with authentic history and AGENTS.md, tagged runnable release, tested quick start, redacted report and evidence index. |
| Automate | Run repeatable regression tests on proposed changes. | [Read-only integration](../mcp.mjs) and [demo skill](../.agents/skills/quantumshift/SKILL.md) support rollback. [CI workflow](../.github/workflows/verification.yml) configured. | Verify hosted CI after authorized publication. |

## Actual work recorded as of 21 December 2026

These are summaries of Codex-assisted work in this project. From 23 December some work was done with Claude, and those rows say so. The model and effort in the Codex rows were read on 25 December from Codex’s own session files, with [a small script](codex-usage.mjs) that copies only times, settings and counts. All 27 requests in this folder from 17 to 21 December used **gpt-6.3-astra** at **high** effort, and all 36 commits up to `a5eb3e0` were made during one of them. See [the record](codex-usage.json). The artifacts document outcomes and are not transcripts. Do not invent earlier commit hashes, approvals, dates, settings or prompt quotations.

| Work | What Codex actually did | What was learned or changed | Verification |
|---|---|---|---|
| Review the initial idea | Compared open-source approaches with the project's research notes and exercised the campus demo with synthetic timing and key-identity cases. | A correct checklist can already catch the early retirement case. Give that baseline credit. | [Research note and reproduction](../research/verification-first.md) |
| Test a second application | Ran the pinned upstream tests and local middleware comparison with two library versions. | The earlier assumption that the older library would reject ML-DSA-44 was wrong on this runtime. The header-only estimate missed one long URL case. | [Experiment summary](../research/moltworker/README.md) and [follow-up plan](../research/moltworker/follow-up.md) |
| Test rollback | Compared actual verifier responses across 75 cache histories, two library versions and three independent key sets per version. Ran separate local wall-clock checks. | The persistent fixture rejected 13 histories in the 75-second experiment. The unmodified app control passed. A conservative 120-second rule would have blocked this schedule. | [Session script](../research/rollback/sessions.mjs), [comparison checks](../research/rollback/verify.mjs) and [wall-clock trace](../research/rollback/wall-clock.json) |
| Plan this release | Checked the public scoring page, examined implementation and research artifacts, asked for the workshop date, and mapped project work to acceptance tests and evidence. | The user selected verification plus assistance and confirmed a 13 December workshop. Target submission is 10 January 2027. | [Release plan](../BUILD_PLAN.md). Model and effort unrecorded. |

## Record each future work session

Use one row per meaningful decision. Keep links relative until publication, then verify them from GitHub. Preserve only redacted excerpts that describe actual work. The rationale is the user's practical reason for choosing a setting. No hidden reasoning traces are needed.

| Date and stage | Task, real prompt excerpt or labeled summary | Model and effort shown at the time | Why this choice | Codex action and artifact | Human decision and reason | Test, result and commit |
|---|---|---|---|---|---|---|
| 18 Dec 2026 · Build, test, debug, automate | User request summarized as starting the build, documenting Codex use and maintaining Git history | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 01](MILESTONE-01.md) | User selected independent verification and assistance. Schedule edits are previews only. | 14 tests passed from a fresh Windows clone at `117bbf0` |
| 19 Dec 2026 · Research, design, build, test and revise | Let developers use their own configurations. Revisit the first design using the supplied repos and security dashboards. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 02](MILESTONE-02.md) | Owner rejected the first layout. Codex moved configuration into a drawer and paired the same history across reviews. | 17 tests passed and the browser flow passed at five widths for `4d2622a`. |
| 19 Dec 2026 · Build, test and compare | Continue with the next planned milestone and preserve evidence and Git history. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 03](MILESTONE-03.md) | Codex selected the remaining Q2 case and kept revocation separate from planned retirement. | 23 tests passed. Eight schedules agreed with the last-expiry checklist. Browser flow and exports verified at `1c4f11a`. |
| 19 Dec 2026 · Build, test and package | Make regression exports independent of the checkout and document the challenge work. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 04](MILESTONE-04.md) | Owner requested independent packaging. Codex kept the existing tests and added an offline ZIP with separate comparison and pass/fail commands. | 27 tests passed. Both scenarios reproduced both original and retest IDs in isolated directories. The browser downloaded both ZIPs at `9c8dc13`. |
| 19 Dec 2026 · Experiment, compare and test | Reconfirm delayed key delivery on the real clock. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 05](MILESTONE-05.md) | Codex repeated the original trial, separated installation from verification completion, and added a delayed resolver with no 90 s login. | Three elapsed runs reproduced the 90 s denial. Both instrumented runs observed acceptance at 93 s. All 32 tests passed at `3e7e86d`. |
| 19–21 Dec 2026 · Build, compare and test | Integrate Q3 and Q4 into the dashboard and preserve challenge evidence. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 06](MILESTONE-06.md) | Codex chose synthetic inputs, separate verdicts and downloadable evidence. | All 324 saved transport cases matched. The key comparison and dashboard browser flow passed. Suite total 36 of 36. |
| 21 Dec 2026 · Plan, evaluate, debug and document | Run Q8 independent evaluation and preserve challenge evidence and Git history. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 07](MILESTONE-07.md) | User requested Q8. Codex froze a separate calculation at `010302c` before running the unchanged verifier and assistant. | Replay tied the schedule formula on 20 plans. Six of seven retests passed. Fixed profile counting in a test and reran all 41 successfully at `8343f08`. |
| 21 Dec 2026 · Build, test and review | Implement Q7 policy controls and preserve the challenge log and Git history. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 08](MILESTONE-08.md) | User requested Q7. Codex separated claim-specific rejection checks and consumer coverage from deliberately incorrect test decisions. | `d259321` and `ec1b086` cover the checker and integrations. 28 of 28 expected rejections, 48 tests passed, Q8 scores unchanged. |
| 21 Dec 2026 · Evaluate, debug and document | Compare migration checks across the planned scenarios and preserve challenge evidence and history. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 09](MILESTONE-09.md) | User requested extended evaluation. Codex kept six separate groups and preserved ties with strong baselines. | Protocol `143987a` preceded the measured scorecard and tests in `a190118`. Two matching live runs, 54 local tests passed and both pinned upstream suites passed 83/83 under UTC. |
| 21 Dec 2026 · Build, evaluate and test | Propose the earliest passing time and compare it with the earlier assistant. | Codex · gpt-6.3-astra · high | No explicit setting choice captured | [Milestone 10](MILESTONE-10.md) | Owner's exact request unrecorded. | `27b8616`, `c540cb8` and `a5eb3e0`. 58 plans compared, 57 tests passed. |
| 23 Dec 2026 · Research and design | Check whether the project is worth building, keep quantum-safe keys as its purpose, and design a professional security site. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Owner used Claude for research and design | [Design pictures, source and build brief](../design/BUILD_BRIEF.md) | Owner rejected the first report screen as too basic, asked for motion and a quantum look, then approved the design. | Design only. No product code. |
| 23 Dec 2026 · Document | Write the missing Milestone 10 note and correct the 93 s figure in the README. | Claude, not Codex · Claude Opus 5.6 | Same session as the build | [Milestone 10](MILESTONE-10.md) | Owner asked Claude to build the next part and may use Codex later. | 57 tests passed on Linux, Node 24.24.0. |
| 23 Dec 2026 · Build and test | Summary: build the approved design here. Test a real local app with six logins, on the command line and in a site. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Owner may use several tools, and may use Codex for later parts | [Milestone 11](MILESTONE-11.md) | Owner approved the design first, then asked for the build. Claude kept the earlier dashboard unchanged. | Sample apps matched the values recorded before the build. `5dab52a`, `124933d`, `fcca8b7` |
| 23 Dec 2026 · Debug and review | Look for results that wrongly say Ready, then test an app in another language. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Same session as the build | [The mistake and its fix](MILESTONE-11.md#the-mistake-this-milestone-made-and-corrected) | Claude replaced its own rule, "the app fetched the list", with proof that the app uses the list. | Three failing tests first, then fixed. PyJWT 2.3.0 and 2.4.0 showed the same fault. 100 tests passed. |
| 23 Dec 2026 · Design and build | Summary: today, only improve the site with more animation and a better storyline, and add the owner's GitHub or LinkedIn. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Owner chose the focus for the day | [Milestone 12](MILESTONE-12.md) | Claude proposed the measured PyJWT lockout as the story instead of adding decoration. Owner then called two parts too bland, with screenshots, and asked for motion in both scroll directions. Claude [rebuilt them](MILESTONE-12.md#after-the-owners-first-look). | 101 tests and six browser flows passed on Linux, Node 24.24.0. |
| 23 Dec 2026 · Design | Summary: the end of the story looks generic, the violet strip of squares is great. Make visitors shocked by the design. Use the Apple design skill, unslop and superpowers. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Owner chose the direction by naming the one part they loved | [Milestone 13](MILESTONE-13.md) | Claude built the site from the bytes of two real test keys, and used two of the three references. The third has no visual design advice. | 101 tests and seven browser flows passed on Linux, Node 24.24.0. Speed on a real graphics card is not measured. |
| 24 Dec 2026 · Build, test and debug | Summary: go on with whatever is left to build. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Same tool as the rest of the site | [Milestone 14](MILESTONE-14.md) | Claude compared the brief with the code, built the missing plan test, and [corrected its own layout mistake](MILESTONE-14.md#mistakes-found-and-fixed) from Milestone 13. | 110 tests and eight browser flows passed on Linux, Node 24.24.0. |
| 25 Dec 2026 · Understand, test and document | Summary: check what else can be important now, and do that as well. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Same tool as the days before | [Milestone 15](MILESTONE-15.md) | Owner allowed read access to the Codex session files. Claude chose a wide test of real libraries over more site design. | 27 libraries in two versions each, every result with two control logins. 117 tests passed in a fresh copy on Linux, Node 24.13.0, and nine browser flows. |
| 25 Dec 2026 · Build, test and debug | Summary: the site is done, now do the backend so that it is really useful for people. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Same tool as the days before | [Milestone 16](MILESTONE-16.md) | Claude read "backend" as the engine behind the site and the command line, and started with the limits that stopped real apps. | 137 library releases tested. Python apps with four processes, cookies and Docker checked for real. 134 tests and ten browser flows passed on Linux, Node 24.13.0. |
| 26 Dec 2026 · Review and debug | Summary: check Codex's milestones 17 and 18, say what is left, and do the four repairs because the Codex limit is over. | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | Task 1 in the Codex task list suggested Codex at medium effort | [Milestone 19](MILESTONE-19.md) | Claude kept every protection from milestone 17 and changed two of its tests on purpose. | 166 tests and 11 browser flows passed on Linux, Node 24.13.0. Tried with python-jose 3.3.0 and PyJWT 2.4.0. |

**Selection discipline.** For a bounded formatting or documentation task, start with a lighter setting if available. For multi-file implementation and tests, choose a setting proportionate to the work. Reserve deeper analysis for conflicting evidence, timing assumptions and independent review. Record the observed setting exactly, including Auto or unknown. Capture a concrete escalation reason if work changes. Do not switch models merely to populate the table.

**Good evidence of judgment.** Preserve a suggestion that the developer declined or revised, the observed result that justified that decision and the follow-up test. For example, the first 90-second study passed without injected delay. A later real-time trace with a delayed response contradicted the broad conclusion. Keep both results.

## Final publication checks

- [ ] Confirm the event's exact stage labels, submission fields and cutoff from workshop material or the signed-in form.
- [ ] Connect each stage to at least one actual action and result. Mark remaining unknowns explicitly.
- [ ] Show one verified migration, one blocked plan, and one incomplete case. Include the export and instructions to rerun it.
- [ ] List tested versions and environment, all material assumptions, a stronger competing check and any known limitation.
- [ ] Confirm the public source tree and its history contain no credentials, private PDFs, bibliographic exports, personal paths or private transcripts. Check evidence links in a clean public copy.
- [ ] With owner authorization, verify public repository access, the runnable release and the submission receipt.
