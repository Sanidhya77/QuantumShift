# QuantumShift | Build plan

**Decision date** 18 December 2026 · **Workshop** 13 December 2026 · **Submission target** 10 January 2027 · **Expected deadline** 13 January 2027

The [GeeksforGeeks challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code) gives one month from the workshop. The expected deadline uses one calendar month. The precise cutoff and any additional fields in the [signed-in submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform) are unverified. Check the workshop material and form before freezing the release. Dates below use India time.

**Implementation checkpoint, 21 December 2026** — [Milestone 01](challenge/MILESTONE-01.md) covers the Q5/Q6 controlled rollback and [Milestone 02](challenge/MILESTONE-02.md) adds the dashboard. [Milestone 03](challenge/MILESTONE-03.md) covers Q2 and correct-plan controls in both directions. [Milestone 04](challenge/MILESTONE-04.md) adds independent offline regression ZIPs to both scenarios. [Milestone 05](challenge/MILESTONE-05.md) reconfirms Q6 on the real clock. [Milestone 06](challenge/MILESTONE-06.md) adds Q3/Q4 to the dashboard. [Milestone 07](challenge/MILESTONE-07.md) freezes and scores Q8 before tuning suggestions. Replay tied the schedule-aware rule. [Milestone 08](challenge/MILESTONE-08.md) checks Q7 policy integrity and coverage in rollback and retirement. [Milestone 09](challenge/MILESTONE-09.md) compares six groups and rechecks both pinned upstream suites. Next, improve constrained assistance, then complete release usability, hosted CI and submission checks. The calendar below retains the original plan.

## The project in one screen

**Pitch** — QuantumShift checks whether a proposed signing change will keep people signed in. When a login breaks, it shows the request, suggests the smallest change worth testing and leaves a regression test the maintainer can run again.

**Primary user** — A Node.js maintainer reviewing an authentication change from a colleague or a coding agent. They own or can model the issuer and at least one verifier. The decision is whether to approve a particular sequence of changes.

**C, independent verification**, owns the verdict. **A, migration assistance**, proposes a policy or rollout change. Both use the same evidence, so the user can check an externally supplied proposal before asking for help.

> A rollout passes normal checks. A fresh verifier accepts the restored login. A verifier that last fetched keys at second 50 refuses that same login. Show the four events that explain the difference. Change one rollout step, rerun the identical checks and export a test that fails if the problem returns.

This is the first complete user journey. Build it through the CLI before spending time on presentation.

### What is distinctive enough to demonstrate?

| Existing work | What to credit | What the judge can try here |
|---|---|---|
| [Factory AI migration plan](https://github.com/Factory-AI/migrate-post-quantum/blob/main/examples/sample-output/REMEDIATION-PLAN.md#L92-L112) and [quantum-safe](https://github.com/DrCintas/quantum-safe/blob/main/skills/quantum-safe/references/tokens-certs-signing.md) | Phased updates, compatibility checks, approval, token lifetime, sizes and rollback are established ideas. | Import a proposed order. Replay the same request against consumers with different histories and identify the first unexpected decision. |
| [JWTShield](https://www.jwtshield.com/) | Snapshot comparisons and sample token checks are useful baselines. | Keep the current published key set identical. Change only when the consumer last learned about it. Show which request changed and why. |
| [Cloudflare security audit benchmark](https://github.com/cloudflare/security-audit-skill/blob/main/bench/README.md) | Benign controls and repeatable evaluation matter. | Run a correct change and a faulty change. Check that a correct plan receives no unnecessary edit. |

The claim to earn is **from a broken login to a verified, reusable regression test in one local review**. The public comparison is documentary. We did not benchmark competing products. Avoid claims of being first, production-safe, or able to predict an outage rate. Ordinary key rotation is a future use of the same mechanism. Post-quantum JWT migration is the challenge demonstration.

## What we have and what remains

| Area | Already demonstrated | Work for the release |
|---|---|---|
| Campus demo | [CLI](cli.mjs), [engine](engine.mjs), [adapter](example/course-api.mjs), [five tests](test/demo.test.mjs), preview diff, approval-bound copy and two read-only [MCP tools](mcp.mjs) | Preserve compatibility. Separate owner expectations from proposal input. Accept an independently supplied declarative rollout. |
| Login continuity | Signed tokens, loopback HTTP and manually chosen key snapshots. The original HTTP success and JOSE verification are separate. | One request through parser, verifier and identity handler. Include a verifier reused across requests and one constructed per request. |
| Research | [15-paper review](research/full-text-review.md), [timing and key experiments](research/verification-first.md), [Moltworker comparison](research/moltworker/README.md) and [rollback study](research/rollback/README.md) | Move the smallest reproducible cases into fast tests. Keep full research runs separate from the judge's default command. |
| Assistance | A rule-based policy change and a project skill scoped to the bundled demo | Explain the first mismatch with observed fields, suggest one constrained change, retest and export a test. AI remains optional. |
| Release | A local working folder and [repository instructions](AGENTS.md) | At inspection this folder had no Git history. Start a real baseline, preserve subsequent decisions, add CI and produce a runnable release with a public-safe evidence pack. |

## The release experience

The following commands and files are **proposed**. The current supported commands are in the [README](README.md).

1. After `npm ci --ignore-scripts` on Node 24.13.0, run `node cli.mjs demo rollback`. It runs a safe control, a knowingly incomplete proposal and a proposed correction in isolated fixtures. Write one local report. A demonstration succeeding means it reproduced the expected outcomes. The blocked proposal must still display BLOCKED.
2. For a developer review, run `node cli.mjs verify --contract examples/campus.json --plan examples/rollback.json`. No cloud login, platform account or hosted model. Support one documented JSON format and the bundled Node adapter. A local integration guide explains how to supply a sanitized policy and request profiles. State when evidence applies only to the reference adapter.
3. Show verdict, affected phase, consumer, first failing time, expected and actual decision, reason, and one replay command. A developer should understand the denial without opening the full log.
4. Run `node cli.mjs suggest --review <id>` to preview one minimal change. The engine checks both versions under the original expectations. The user can also supply an alternative proposal. No model can change the verdict.
5. Export a portable, synthetic regression case. It runs against a chosen plan, passes the corrected version and fails the original. Include a plain Node test or fixture plus a pinned runner and instructions. Verify it works from a clean folder without the agent or a network service.
6. Only the user can approve the exact reviewed plan for separate staged copies. Preserve the existing local CLI boundary. No automatic application, deployment or write-enabled MCP method.

### The report a judge should see

Generate static HTML from the same sanitized result as JSON and Markdown. Local HTML works without a server. Use a readable table and text verdict when scripting is disabled. Keep dependencies small.

- **Overview.** Display the target, scope, evidence version, number of unexpected denials and grants, unknowns, and verdict. Separate intentional negative controls from failed requirements.
- **Timeline.** Three rows show the issuer, intermediary and verifier. Selecting an event reveals when a key was published, returned and installed. Label controlled time separately from wall-clock measurements. Use text and icons alongside color.
- **First broken login.** Compare a fresh and a persistent consumer side by side. Highlight the one differing event, status, lookup count and JOSE reason. Distinguish HTTP 431 before authentication from HTTP 401 after it.
- **Change review.** Show the proposed configuration or sequence diff, result before and after, remaining uncertainty, retained negative controls and a copyable test command. A view filter never alters the verdict.
- **Evidence.** Link each inference to a case ID, measured row and research note. Show the runtime and lockfile version. Label a recorded example as recorded. Never present a stored result as a live run.

## Engineering design

Keep Node.js 24.13.0 and the lockfile. Reuse jose, Zod, the current diff library and Node's test runner. Use native HTML, CSS and a small amount of client JavaScript. No database, background service, new agent protocol or new cryptography is required.

| Proposed boundary | Responsibility | Invariant |
|---|---|---|
| `src/contract.mjs` | Parse versioned JSON with bounded fields, cohorts, required consumers, expected identity, allowed algorithms and overlap, deadlines, known time bounds and transport budgets. | No executable input, external URLs, secrets or model instructions. Missing required evidence stays visible. |
| `src/plan.mjs` | Normalize proposed publish, prepare, switch, rollback and retire events. Generate cases around boundaries and compare with a separately stored expectation table. | The proposal cannot edit the expected results. Rollback and retirement are alternate branches. |
| `src/replay.mjs` and `adapters/` | Run fresh and persistent consumers with ephemeral keys, synthetic cohorts, disposable loopback listeners and isolated clocks. Keep real-time experiments optional. | Drive the actual library through requests. Record which layers ran. Use no real accounts, external discovery or arbitrary repository execution. |
| `src/verdict.mjs` | Compare observed identity and allow/deny reason against the contract. Group unexpected grants and denials separately. | A denial due to infrastructure failure never satisfies an expected authentication rejection. |
| `src/suggest.mjs` | Produce a bounded change, test it and compare every required assertion. | No change to owner policy, algorithm target, size limit, issuer, audience, expiry or revocation. No proposal on a clean case. |
| `src/evidence.mjs`, CLI and reports | Emit a redacted trace, review ID, proposed diff and test fixture. Keep the skill and MCP as thin read-only interfaces. | One source of verdicts. No token, key material, cookie, personal identity or arbitrary HTML in output. |

**Review identity.** Hash canonical policy, plan, scenario set, adapter and checker versions, dependency lock, runtime, proposed diff and normalized outcomes. Exclude random key bytes, local paths, timestamps and elapsed jitter. Recompute before staging. Changed expectations require separate review. A digest identifies a review and does not authenticate a person. Plan inputs must be treated as data even when a repository contains instructions for an agent.

**Evidence row.** Use case ID, phase, cohort, consumer, clock kind, send and receive times, symbolic key IDs, lookup count, intended decision, observed status, identity-match flag, reason, layer reached and evidence source. Record bounds and unobserved states separately. Use symbolic identities instead of raw claims.

**Verdicts.** READY FOR REVIEW requires all mandatory assertions and controls. BLOCKED means an observed policy mismatch. INCOMPLETE means required evidence is absent or invalid. Show known failures even when coverage is incomplete. Keep exit 0 for ready, 2 for blocked, 1 for execution failure and reserve 3 for incomplete in the new command. Only an explicitly approved ready review can generate staged copies. Maintain the existing audit interface and codes.

### How a suggestion earns its place

First reduce the failure to the fewest events that still reproduce the same reason. Start with one-variable comparisons, not a general optimizer. Retain the full trace and call the result a reduced example unless minimality was proven. Change one variable and re-run the complete suite from fresh state.

| Observed issue | Candidate action | What must still pass |
|---|---|---|
| Last legitimate token outlives planned retirement | Move the retirement step within the approved window using all signers' last issuance, lifetime and permitted clock tolerance. | Test immediately before and at expiry. If the mandatory deadline conflicts or the key was revoked, do not extend trust. |
| Restored signer is unknown to a subset of consumers | Prepublish the approved backup key earlier, or gate issuance on supported readiness evidence. Test delayed key installation as well as typical delivery. | Old and new sessions, cold start, intermediate refresh and delayed responses. Missing bounds mean INCOMPLETE. A blanket 90-second wait is not a verified repair. |
| Duplicate credential exceeds a modeled ingress limit | If the upstream owner permits it, test the verified assertion alone on that internal hop. Otherwise identify the responsible owner. | Same request and identity, long and short URLs, wrong audience, expiry and relevant login flows. Never raise the budget automatically. |
| Changed key material under a reused ID | Flag the difference and request an approved rotation plan with distinct IDs. | No automatic trust in a replacement. Test both cached and fresh consumers. |
| Already-correct plan or unsupported environment | Return no change or specific missing evidence. | Zero silent fallback, zero invented support. |

## From research to acceptance tests

The [full-text notes](research/full-text-review.md) give paper numbers, pages and caveats. They cover 15 papers including a preprint. The design choices below are ours. Numerical targets come from our fixtures unless marked as goals.

| Research basis | Decision | Acceptance test |
|---|---|---|
| 01 Sunera and 02 Özetci & Demir | Separate token lifecycle, wire size and identity. | Test the same claims across signing algorithms. Record serialized and parser counts, and distinguish expected expiry from transport failure. |
| 03 Campbell and [Deininger & Slany](https://www.mdpi.com/2624-800X/6/5/153) | Test the evaluator as well as the proposed fix. | A known-good migration passes without edits. A deny-everything comparison fails. A patch that edits its own expected results cannot pass. |
| 04 Sharma, 05 Ahmed and 06 Das | Publication, consumption and issuance are distinct steps. Aggregate availability cannot certify one critical login. | Reject premature issuance on one required consumer even if every other case passes. Require a rollback trace and mark a missing one incomplete. |
| 07 Fabrizio and 09 Dissanayake | A shared issuer has heterogeneous consumers. | Compare the same signed sessions under fresh and persistent lookup histories and exercise the independent rollback branch. |
| 08 Alwash and 12 Dumitraş & Narasimhan | Verify recovery and versions used in combination. | Carry sessions across a change. A clean restart alone cannot satisfy recovery coverage. |
| 10 Mittal & Gupta, 11 Gupta & Mittal and 13 Mondal | Compare simulations with observation and bound AI authority. | Preserve a controlled trace and a separately labeled elapsed-time trace. Model explanations cannot convert a failure or unknown to ready. |
| 14 Schardong and 15 Sim (preprint) | Track repeated key retrieval and reconnects. | Reuse the same synthetic token across new connections. Record request, key response and installation independently. |

### Cases to ship and how to score them

| Case | Evidence already measured | Release criterion |
|---|---|---|
| Q1 · Correct migration and no-op | The campus ML-DSA-44 preview passed 13 candidate checks. | Keep the original passing fixture and add a known-good phased plan under the expanded contract. No unnecessary patch. |
| Q2 · Last issuance | [Issuance experiment](research/verification-first.md) found 59 of 60 still-valid tokens lost at an early cutoff in each constructed branch. | Detect the late token. Show a corrected order, test the final second and the expiry boundary, and keep immediate revocation separate. |
| Q3 · Size and path | [Moltworker study](research/moltworker/README.md) observed seven target denials at an 8,000-byte local setting. The revised parser-aware rule explained all seven. | Keep the updated rule as a strong baseline. Reproduce the 32-character profile at the short and long URL. Keep the campus 4,096-byte ML-DSA-65 block separate. |
| Q4 · Key identity | [Replacement experiment](research/verification-first.md) produced different decisions with identical key names. | Detect changed key material. Credit a public-key comparison for also catching this. |
| Q5 · Rollback histories | [Rollback study](research/rollback/README.md) saw 13 of 75 first-fetch histories fail at 75 s in the persistent fixture. The unchanged Moltworker path passed. | Reproduce the 45/46 and 58/59 transitions plus the 50 s example. Run the full 75-case sweep in extended verification. Keep key age, lookup count and recovery observable. |
| Q6 · Response in flight | [One elapsed-time follow-up](research/rollback/in-flight.json) saw a three-second response delay defeat the 90 s estimate. | Make the controlled replay deterministic, preserve the measured trace and rerun separately on the wall clock. No pass based only on a fixed wait. |
| Q7 · Policy integrity | [28 expected rejections across six reviews](challenge/MILESTONE-08.md). All matched the required reason. | Wrong audience, issuer, expired and altered signature stay denied for the right reason. Missing timing or consumer evidence cannot pass. Deliberately incorrect grants use a synthetic decision stub. |
| Q8 · New evaluation | The research cases above were used to design the tool. | Before tuning suggestions, freeze a new profile, permitted overlap, latency range and consumer schedule with independently labeled outcomes. Keep the evaluation inputs separate from examples used to implement repairs. Publish any exclusions. |

**Fair comparison.** Run identical scenarios through the existing suite, the updated checklist, a conservative timing rule and replay. Compare unexpected grants, avoidable denials, incorrect blocks of a labeled valid plan, incomplete verdicts, unnecessary edits, setup time and run time. Show totals per scenario and distinguish repeated runs from distinct cases. Record differences even when the checklist wins. The 120-second conservative comparison already blocks both original timing plans. Its sufficiency is unproven. An interesting new result would be showing exactly why an approved plan works within a bounded envelope where a conservative rule abstains. Do not assume that result.

**Claim threshold.** The demo must show a reproducible failure, an unchanged policy, a correction that survives every required test, and an exported regression case. Claim additional value over the strongest baseline only if the fresh evaluation supports it. If it ties, present the actual benefit as diagnosis and repeatable migration tests. If a verified correction cannot be found, return BLOCKED with the most informative evidence.

## Solo delivery calendar

The dates are delivery targets. Each row ends with working evidence. Prefer small, real commits for the decisions below. Avoid backdating the prototype or reconstructing historical prompts.

| Dates, IST | Deliverable and work order | Done when |
|---|---|---|
| Dec 18–19 | **Baseline and evidence.** Inspect the public file list, protect private research files, initialize local history during implementation, capture today's starting point, check the signed-in form and record workshop stage names. Pin the tested runtime and fixtures. | A clean copy runs the existing five tests. The 44 sample passes and 65 blocks. Actual Codex work is logged from the start. |
| Dec 20–22 | **Contract and independent verdict.** Add schemas, baseline and candidate inputs, separate expected decisions, phase cases, evidence rows and incomplete handling. Freeze Q8 before tuning suggestions. | CLI accepts two supported plans and rejects missing evidence. A wrong expected decision in the proposal cannot change policy. |
| Dec 23–26 | **First end-to-end proof.** Bring the Q5 fresh, long-running and intermediate key histories into the bundled adapter. Preserve the synthetic local issuer and HTTP verification. Add Q6 and Q2. | One command shows the same restored login accepted and denied, with the first mismatched event and no stored credentials. |
| Dec 27–29 | **Migration assistance.** Generate one rollout change, replay the entire policy, preserve the original failure and export the regression case. Add the no-op and changed-review checks. | A fresh copy runs the test against the original and revised plan and shows the expected change. No stage operation without specific approval. |
| Dec 30–Jan 1 | **Presentation.** Generate static HTML, a readable timeline and before/after evidence. Bring in Q3, Q4 and observed-versus-modeled labels. | A new reader can name the affected consumer, the failed step and the proposed action from the report alone. |
| Jan 2–4 | **Codex and quality.** Integrate bounded explanations into the demo skill, keep both MCP tools read-only, add CI, run Q7, and test malformed input, changed approvals, redaction and offline operation after install. | CLI and agent outputs agree, negative controls still fail as intended and reports contain no raw credentials. |
| Jan 5–6 | **Evaluate and freeze features.** Run Q8, all comparison methods, extended sweeps and optional elapsed-time reconfirmation. Recheck the pinned upstream fixture separately. | Publish a comparison table with limitations. Freeze the feature set and fix only acceptance or usability defects. |
| Jan 7–9 | **Release rehearsal.** Test a fresh install on Windows and a second CI environment. Prepare the README quick start, research references, walkthrough, tagged artifact and evidence pack. Review the public file list and history. | A clean environment reproduces the principal result. All links, version numbers, labels and explicit approvals are checked. |
| Jan 10 | **Target submission.** With separate owner authorization, publish the public repository and runnable release and complete the official form. | Verify public access, artifact download, evidence links and submission receipt. |
| Jan 11–13 | **Contingency.** Address access, packaging and submission issues. | No new features. Respect any earlier official cutoff. |

**If behind schedule** — protect Q1, Q2, Q5, Q6, Q7, one real correction, the export, the clean install and the evidence pack. Cut animation, dashboard extras, general adapters and new agent integrations first. Keep Q3/Q4 as documented evidence if their interactive views slip. Include the bounded Q8 comparison wherever possible, and report any omitted evaluation explicitly.

## Challenge strategy and release checklist

The [official page](https://www.geeksforgeeks.org/build-with-codex-access-code) lists these weights and asks for a public GitHub repository with history and AGENTS.md, a Codex Evidence Pack, and a live URL or runnable release. Choose a runnable local release for this project. The short video and report are our proposed supporting material.

| Category | Points | Evidence a judge can inspect |
|---|---:|---|
| Lifecycle coverage and depth | 30 | One linked decision, artifact and verification per stage in the [evidence tracker](challenge/EVIDENCE.md). Include a change of approach based on a failed experiment. |
| Codex capability use and fit | 25 | Traceable research synthesis, actual edits and test runs, a scoped skill demonstration, read-only MCP parity, review findings and automated replay. Use only capabilities that contribute to the result. |
| Model and reasoning-effort discipline | 20 | Log the visible model and effort for each actual session, why selected, work accepted or rejected, and how it was checked. Mark unavailable settings as unknown. |
| Working result and engineering craft | 15 | Clean install, deterministic test suite, redaction, clear exit codes, stable report, reproducible failure and independent test export. |
| Problem and originality | 10 | A maintainer's problem, honest competing baselines, independent measurement and a one-change comparison. |

**Quality gates.** Keep `node --test test/demo.test.mjs`, `node cli.mjs audit ML-DSA-44` and `node cli.mjs audit ML-DSA-65` after changes to engine, adapter, skill or MCP. Verify exit 2 for the expected 65 block. Add a fast suite for the new contract and a slower matrix for release verification. Keep CI permissions read-only wherever possible, with no deploy credentials. Never run an untrusted application as part of automatic review. After a clean install, aim for the default replay to finish within 30 seconds on a disclosed machine. Measure this before advertising it. Keep the longer elapsed-time experiment separate.

**Privacy and publication.** Review the allowlist before the first commit. Exclude university PDFs, raw bibliographic exports, temporary checkouts, dependency directories, local paths, environment files, signed tokens, private keys and raw output. Sanitize challenge screenshots and transcripts. Create a public bibliography that works without private PDF links. Verify licenses and attribution for redistributed content. Never publish private study material as proof. Public release, user-facing submission and approval of an exact migration review are separate actions.

### Two-minute walkthrough

| Time | What to show |
|---|---|
| 0–15 s | “Would you approve this signing change if a working rollback still left some logins broken?” Show the approved policy and ordinary checks passing. |
| 15–45 s | Run the local replay. Compare a fresh verifier with one that fetched keys at 50 s. The same restored login receives 204 and 401. Show the missing key lookup. |
| 45–65 s | Select the last fetch. Explain the previous key set and the cooldown with a short timeline. Distinguish the persistent fixture from the unchanged Moltworker control. |
| 65–95 s | Show a constrained proposal and rerun the original checks. Include delayed delivery and one intentionally denied request. Show a real measured result, including a block if unresolved. |
| 95–110 s | Run the exported regression test against the original and corrected plan. Show the unchanged owner policy. |
| 110–120 s | Show the evidence pack, stronger baseline and reproducible command. Close on the decision and its limits. |

**First implementation ticket.** Capture the baseline and freeze a separately authored owner contract. Then run a single restored login through the fresh and 50-second consumers. The first milestone ends when the CLI can point to the failing event and explain why no refresh happened. Everything else depends on that evidence.
