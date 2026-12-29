# Milestone 24 · Do not pass a scan that missed a file

29 December 2026 · Claude, not Codex · effort setting not shown to the owner · Windows, Node 24.13.0

**Claude checked Codex's milestones 20 to 23. Their results hold. The scan could pass a project with a package file it had not read. That is fixed, along with wording on the hosted demo and in the notes.**

## Why Claude did this

The Codex usage limit had run out. The owner asked Claude to do the backend and frontend fixes.

## The check of milestones 20 to 23

- All 171 tests passed on Windows before any change.
- The staged local ZIP had the checksum written in [milestone 20](MILESTONE-20.md), and its files matched the code.
- Both action versions in the pull request example matched their official tags.
- A pattern search and a reading of the diff found no secrets. No dependency was added.

## What was wrong and what changed

| Problem | Now | Commit |
|---|---|---|
| A broken `package-lock.json` beside a good `requirements.txt` was named as not read, but the scan exited with 0. A pull request would pass | Exit 1, and the text says that the scan is not complete. A known failure still gives 2. The page also says that its result is not complete | `bd05a85` · [`src/scan/command.mjs`](../src/scan/command.mjs), [`site/libraries.mjs`](../site/libraries.mjs) |
| After a passing sample, the hosted Switch page said "No app checked yet" | It says that the demo only tests samples, and that the local edition checks your own apps | `3375993` · [`site/switch.mjs`](../site/switch.mjs) |
| The hosted live log spoke of "your test copy" | It says "the sample app" | `3375993` · [`hosting/build.mjs`](../hosting/build.mjs) |
| The pull request example used a scanner without the npm alias and Go replacement fixes | It uses `bd05a85`, which has them and the new exit code | `5944cd2` · [workflow](../examples/github-actions/quantumshift.yml) |
| The walkthrough named Codex and then a false pass that was found and fixed with Claude | It names the four wrong Ready results that Codex found in [milestone 17](MILESTONE-17.md#when-ready-was-wrong) | This commit · [walkthrough](WALKTHROUGH.md) |

A folder that is too deep or cannot be opened is still only named. It does not change the exit code, because nobody knows if it holds a package file.

The [usage record](codex-usage.json) was made again. It now has 36 requests, and milestone 23's commits belong to their request.

## Tests

- The new scan test failed on the old code with exit 0 instead of 1. The new check of the live log text in the hosted browser test failed too. That run stopped there, so the new check of the Switch text was not seen to fail.
- `npm test` in PowerShell: 172 of 172 passed in 61.7 seconds. ML-DSA-44 returned exit 0 and ML-DSA-65 the expected exit 2.
- [Local browser test](site.browser.mjs): all 11 flows passed when run alone. An earlier run beside `npm test` stopped at the fifth flow. Its error text was not kept, so the cause is not known.
- [Hosted browser test](hosted.browser.mjs) on the staged files: passed. The live site was not used.
- The two commands of the pull request example ran in Git Bash against a clone at `bd05a85`:

| Input | Exit |
|---|---|
| PyJWT 2.4.0 | 2 |
| PyJWT 2.5.0 | 0 |
| PyJWT 2.5.0 beside a broken `package-lock.json` | 1 |
| No package file | 1 |
| npm alias for node-jose 2.2.0 | 2 |

Claude also looked at Home, Check, the sample report, Switch and Libraries at 1536 × 730 and 390 pixels wide. No text ran off the page and nothing had to be fixed.

## Limits

- A broken test fixture that is named like a package file now also gives exit 1.
- The pull request example needs `bd05a85` on GitHub. Until the commits are pushed, its checkout step fails. It has not run on GitHub.
- The live demo and its ZIP keep the old text and the old scan page until the next deployment.
- Not run on Linux before the commit.
