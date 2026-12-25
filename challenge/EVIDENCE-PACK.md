# QuantumShift · Evidence pack

**The problem.** Apps check logins with a public key list. Teams must soon add quantum-safe keys to it. We added one real ML-DSA-44 key and tested 27 login libraries: with versions from December 2024, [12 of 27 refused a normal login](../research/libraries/README.md). QuantumShift finds this in your own app before your users do.

**Try it in two minutes.** With Node.js 24.13.0 or newer:

```sh
npm ci --ignore-scripts
npm start
```

Open the printed address and press **Break a sample app yourself**. Then open **Switch** and press **Test this plan**. Everything runs on your computer with throwaway keys. The [README](../README.md) has the steps for your own app.

## Who built what

| Part | Tool, model and effort | Commits |
|---|---|---|
| Research, the login replay, the assistant, the dashboard, the offline test packages, the read-only MCP server and the evaluations | Codex · gpt-6.3-astra · high | 36, up to `a5eb3e0` |
| The check for your own app, the site, the plan test, the library tests and the project scan | Claude, not Codex · Claude Opus 5.6 · effort not shown to the owner | All after `a5eb3e0` |

The Codex settings are not from memory. [A script](codex-usage.mjs) reads them from Codex's own session files, and [its output](codex-usage.json) lists the time, model, effort and commits of each of the 27 requests. It copies no prompts and no answers.

**What the record also shows.** Every request used the same model at high effort, small ones too. The [next Codex tasks](../design/CODEX_TASKS.md) each name an effort and a reason before they start.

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

## What is not proven

- Docker was tested on Linux only. Docker Desktop on Windows and Mac is not.
- With several processes, a run very likely reaches each one, but it cannot prove it.
- A pass covers six logins to one page of one test copy. It is not a security audit.

The [full log](EVIDENCE.md) has one row for each piece of work, with the owner's decisions and the commits.
