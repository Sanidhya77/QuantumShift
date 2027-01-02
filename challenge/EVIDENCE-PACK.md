# QuantumShift · Evidence pack

[Two-minute walkthrough](WALKTHROUGH.md) · [Release notes for 0.2.0 and 0.1.0](../CHANGELOG.md)

**The problem.** Publishing a quantum-safe key can interrupt existing RSA logins before anyone switches signers. In the December 2024 snapshot, [12 of 27 integrations refused a normal login in at least one key order](../research/libraries/README.md). Ten refused both orders and two depended on order. In the December 2026 snapshot four were affected. A [separate Windows implementation](MILESTONE-18.md) repeated six integrations across both snapshots and matched all 12 outcomes.

**[Run the hosted demo](https://quantumshift.netlify.app/#/check).** Run the six checks on **Report service**, open the report, then select **Test the updated sample**. Try **Billing app** to see a failure after restart. [Test a switch plan](https://quantumshift.netlify.app/#/switch) to compare three schedules. The public backend only accepts sample choices and preset times.

**Run it locally.** Use Node.js 24.13.0 or newer.

```sh
npm ci --ignore-scripts
npm start
```

Open the printed address and press **Break a sample app yourself**. Then open **Switch** and press **Test this plan**. Everything runs on your computer with throwaway keys. The [README](../README.md) has the steps for your own app.

## Who built what

| Part | Tool, model and effort | Commits |
|---|---|---|
| Research, the login replay, the assistant, the dashboard, the offline test packages, the read-only MCP server and the evaluations | Codex · gpt-6.3-astra · high | 36, up to `a5eb3e0` |
| The original app check, site, plan test, library tests and project scan | Claude · Claude Opus 5.6 · effort not shown to the owner | [Milestones 11–16](EVIDENCE.md), through `d592c31` |
| Independent review, regression fixes and a separate six-reader repeat | Codex · [recorded settings](codex-usage.json) | [Milestone 17](MILESTONE-17.md) and [Milestone 18](MILESTONE-18.md) |
| A check of that review, and four repairs | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | [Milestone 19](MILESTONE-19.md) |
| Hosted demo, downloadable local edition and live browser checks | Codex · [recorded settings](codex-usage.json) | [Milestone 20](MILESTONE-20.md) · `e385af8` |
| Fresh-clone walkthrough, offline scan fixes and Windows Docker Desktop check | Codex · [recorded settings](codex-usage.json) | [Milestone 21](MILESTONE-21.md) · `4910e38` |
| [GitHub Actions example](../examples/github-actions/quantumshift.yml) and six local cases | Codex · [recorded settings](codex-usage.json) | [Milestone 22](MILESTONE-22.md) · `992de12` |
| Release notes, walkthrough and browser rehearsal | Codex · [recorded settings](codex-usage.json) | [Milestone 23](MILESTONE-23.md) · `fecb329` |
| A check of milestones 20 to 23, the exit code for unread package files and the wording of the demo | Claude, not Codex · effort not shown to the owner | [Milestone 24](MILESTONE-24.md) |
| Forged logins, the key attack and the 27-library attack test | Claude, not Codex · effort not shown to the owner | [Milestone 25](MILESTONE-25.md), [26](MILESTONE-26.md) and [27](MILESTONE-27.md) |
| Docs page, new NIST dates, attacks in the live demo and the 0.2.0 release | Claude, not Codex · effort not shown to the owner | [Milestone 28](MILESTONE-28.md), [29](MILESTONE-29.md) and [30](MILESTONE-30.md) |
| Made-up keys, ML-DSA-65 and ML-DSA-87 | Claude, not Codex · effort not shown to the owner | [Milestone 31](MILESTONE-31.md) |
| Test with the authentik login server, test logins of a real length | Claude, not Codex · effort not shown to the owner | [Milestone 33](MILESTONE-33.md) |
| Switch page that tests itself and the phone menu | Claude, not Codex · effort not shown to the owner | [Milestone 32](MILESTONE-32.md) |
| Link preview: title, description and picture for shared links | Codex · [recorded settings](codex-usage.json) | [Milestone 34](MILESTONE-34.md) · `9057e2f` |

The [usage script](codex-usage.mjs) reads Codex session metadata. Its [output](codex-usage.json) records each of the 27 requests in the initial build and subsequent requests separately. An open request can leave recent commits in `otherCommits`. The milestone logs link the changes to the work. The export contains no prompt or answer text.

**What the record also shows.** All 37 recorded requests used the same model at high effort, including small tasks. The [suggested effort levels](../design/CODEX_TASKS.md) are planning notes. Milestone 18 ran at high effort despite the medium recommendation.

## The eight stages

The first and last names are from the [challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code). The six between are ours.

| Stage | What was done | Proof |
|---|---|---|
| Understand | Codex reviewed 15 papers and the open-source tools that exist | [Paper notes](../research/full-text-review.md), [existing tools](../research/open-source-opportunities.md) |
| Plan | Codex fixed the expected results before the code that would be judged by them | [Build plan](../BUILD_PLAN.md), [frozen protocol](../evaluation/q8/PROTOCOL.md) at `010302c` |
| Design | The owner's rules and the proposed change are separate files, so a proposal can't edit its own exam | [Rollback plan](../research/rollback/plan.md), `391146c` |
| Build | Codex replayed real logins over HTTP, then added the assistant and the dashboard | [Milestone 01](MILESTONE-01.md), [Milestone 02](MILESTONE-02.md) |
| Test | 20 rollback plans scored against answers fixed in advance, 28 of 28 required refusals, and 58 plans for the assistant | [Milestone 07](MILESTONE-07.md), [08](MILESTONE-08.md), [10](MILESTONE-10.md) |
| Debug and review | A delayed answer broke the first timing rule, and a hostile review found three false passes | [Milestone 05](MILESTONE-05.md), [Milestone 11](MILESTONE-11.md#the-mistake-this-milestone-made-and-corrected) |
| Ship | A tested offline package for each review, and a site that starts with one command | [Milestone 04](MILESTONE-04.md), [README](../README.md) |
| Automate | A read-only MCP server and a project skill for Codex, a command with exit codes for scripts, and a workflow that [passed on Windows and Linux](https://github.com/Sanidhya77/QuantumShift/actions/runs/51751378431) on 25 December 2026 | [`mcp.mjs`](../mcp.mjs), [skill](../.agents/skills/quantumshift/SKILL.md), [workflow](../.github/workflows/verification.yml) |

## Results that went against us

- **A simple formula tied our replay** on all 20 frozen plans. We say so and claim no better accuracy. [Milestone 07](MILESTONE-07.md)
- **A 90 second wait looked safe and was not.** A three second delay broke it, seen on the real clock. [Milestone 05](MILESTONE-05.md)
- **Our own check said Ready when it was wrong.** Some apps fetch the new list and keep using the old one. Three failing tests came first, then the fix. [Milestone 11](MILESTONE-11.md#the-mistake-this-milestone-made-and-corrected)
- **A later review found four more wrong Ready results.** One test app only seemed to use the new list, one refused it when the new key came first, and two accepted an expired or a fake login from the new signer. Codex wrote the failing tests, then the fixes. [Milestone 17](MILESTONE-17.md#when-ready-was-wrong)

## What is not proven

- Docker was tested on Linux and with the bundled sample on Windows Docker Desktop. Mac remains untested.
- With several processes, a run very likely reaches each one, but it cannot prove it.
- A pass covers six checks on one page of one test copy. Additional requests exercise controls and key-list adoption. A full security audit is outside the scope.

The [full log](EVIDENCE.md) has one row for each piece of work, with the owner's decisions and the commits.
