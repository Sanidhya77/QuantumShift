# Next tasks for Codex

Written 25 December 2026 with Claude, updated on 26 December after milestone 19. Each task names an effort and a reason. Start a new Codex chat in this folder for each one, set the effort first, and paste the text.

After each task, Codex records its own settings:

```sh
node challenge/codex-usage.mjs > challenge/codex-usage.json
```

## Done

- **Run everything on Windows:** all tests passed in PowerShell in [milestone 17](../challenge/MILESTONE-17.md) and [18](../challenge/MILESTONE-18.md). [Milestone 21](../challenge/MILESTONE-21.md) covers Docker Desktop on Windows.
- **Review the new code as an attacker:** [milestone 17](../challenge/MILESTONE-17.md).
- **Repeat the library test:** [milestone 18](../challenge/MILESTONE-18.md).
- **Repair what the review made harder to use:** done by Claude in [milestone 19](../challenge/MILESTONE-19.md), because the Codex limit had run out.

## 1. Try it as a new user · completed 29 December 2026

See [the walkthrough and limitations](../challenge/MILESTONE-21.md). The original task follows.

*Reason: many steps, but each one either works or does not.*

> Read AGENTS.md. Act as a developer who has never seen this project. Work in a new empty folder outside this one, with a fresh clone of this local folder, because GitHub may not have the newest commits yet. Follow README.md only, word for word. First run the scan on three small projects that you create: npm, Python and Go. Then check an app with `--start`, and one in Docker Desktop with `--container`, `--start` and `--stop`. Write down the time to the first useful result, every place where you had to guess, and every message that did not say what to do next. You are not a real new user, so do not call the time a user study. Fix the README and the messages where you got stuck. Record everything, also what you could not test, in a new milestone and in challenge/EVIDENCE.md. Commit. Do not push.

## 2. Let teams run the scan on every change · completed 29 December 2026

See the [workflow](../examples/github-actions/quantumshift.yml) and [local verification](../challenge/MILESTONE-22.md). The original task follows.

*Reason: a short example from commands that already exist.*

> Read AGENTS.md and the scan part of README.md. Add a short section "Run it on every pull request" with a GitHub Actions example that runs the scan with a fixed version and stops when a library breaks. Use the exit codes that exist. Explain in one sentence what exit 0, 1 and 2 mean there. Test the same commands locally on one project that breaks and one that works. Commit. Do not push.

## 3. Prepare the release text · completed 29 December 2026

See the [0.1.0 draft](../CHANGELOG.md), [walkthrough](../challenge/WALKTHROUGH.md) and [verification notes](../challenge/MILESTONE-23.md). The original task follows.

*Reason: short writing from facts that are already in the folder.*

> Write CHANGELOG.md for version 0.1.0 and a two minute walkthrough script in challenge/WALKTHROUGH.md. Use only facts from README.md and challenge/EVIDENCE-PACK.md. Say that 2 of the 12 libraries failed only when the new key came first. Check every link in both files. Do not publish anything. Commit.

## Later, after the first release

- Publish the package on npm, so that people can type `npx quantumshift scan`. The owner needs an npm account for this.
- Test the newest library releases every week in a GitHub workflow, so that the scan stays correct.
- Logins split over several cookies, and the larger ML-DSA-65 and ML-DSA-87 keys.
