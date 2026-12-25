# Next tasks for Codex

Written 25 December 2026 with Claude. Claude wrote most of the code since 23 December, so another tool should review it. Each task names an effort and a reason. Start a new Codex chat in this folder for each one, set the effort first, and paste the text.

After each task, Codex records its own settings:

```sh
node challenge/codex-usage.mjs > challenge/codex-usage.json
```

## 1. Run everything on Windows · low effort

*Reason: the steps are fixed and the result is a pass or a fail.*

> Read AGENTS.md. On this Windows computer run npm ci --ignore-scripts, npm test, npm run rollback and npm start. Open the printed address and run both sample apps on the Check screen. If Docker Desktop is installed, also run node cli.mjs check-app with --container, --start and --stop on examples/apps/both.mjs in a node:24-slim container, as challenge/MILESTONE-16.md shows. Do not change code. Write challenge/MILESTONE-17.md with the Node version, the number of tests, every failure with its message, and what you did not test. Add a row to challenge/EVIDENCE.md with your model and effort. Commit.

If something fails, fix it in a new chat with medium effort.

## 2. Review the new code as an attacker · high effort

*Reason: false passes are hard to see, and a wrong "Ready" locks people out.*

> Read AGENTS.md, challenge/MILESTONE-11.md, challenge/MILESTONE-14.md and challenge/MILESTONE-16.md. Review src/check, src/scan, site/packages.mjs, src/plan, src/site.mjs and site as a hostile reviewer. Claude wrote them, so do not trust the notes. Look first for an app that would break in real use but gets Ready, then for a plan that would lock people out but is shown as holding, then for a login or private key that reaches a file, the page or another computer. For each finding write a failing test before you fix it. Also list what you suspected and could not confirm. Record findings, my decisions and commits in a new milestone and in challenge/EVIDENCE.md. Commit.

## 3. Repeat the library test · medium effort

*Reason: the method exists, but the claim "12 of 27" is the headline and needs a second look.*

> Read research/libraries/README.md. Check that each small program in that folder uses its library the way the library's own documentation shows. List every one that does not, with a link. Then choose three libraries that failed and three that passed, repeat them yourself with a new small program, and compare. If a result is wrong, correct the program, run it again and update every number. Record it in challenge/EVIDENCE.md. Commit.

## 4. Prepare the release text · low effort

*Reason: short writing from facts that are already in the folder.*

> Write CHANGELOG.md for version 0.1.0 and a two minute walkthrough script in challenge/WALKTHROUGH.md. Use only facts from README.md and challenge/EVIDENCE-PACK.md. Check every link in both files. Do not publish anything. Commit.
