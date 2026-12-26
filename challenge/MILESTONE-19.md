# Milestone 19 · Repair what the review made harder to use

26 December 2026 · Claude, not Codex · Claude Opus 5.6 · effort setting not shown to the owner · Linux, Node 24.13.0

**Claude checked Codex's milestones 17 and 18. Their results hold. Four changes had made the tool harder to use, and those are repaired without giving up the protection they added.**

## Why Claude did this

The owner asked Claude to check Codex's work. Claude wrote the four repairs down as a task for Codex at medium effort. The Codex usage limit had run out, so the owner asked Claude to do it.

## The check of milestones 17 and 18

- All 159 tests and 11 browser flows passed on Linux.
- The new tests of milestone 17 fail on the code from before it, as they should.
- The library repeat of milestone 18 gave the same rows on Linux as on Windows.

## What was wrong and what changed

| Problem | Now | Code |
|---|---|---|
| An app that did not start gave no reason. The message named local logs, but the output had been thrown away | The last 20 lines are shown if the app does not start. Logins, keys, passwords and the values from `--env` are hidden. The output of an app that starts stays hidden | [`src/check/output.mjs`](../src/check/output.mjs), [`start.mjs`](../src/check/start.mjs) |
| The scan answered Unknown for every release newer than our tests, so it would get worse each week | A newer release of the same major version gets the answer of the newest tested one, marked as not tested. A new major version stays Unknown | [`site/packages.mjs`](../site/packages.mjs) |
| The scan no longer named the fixed version for an older release without a clear answer | It names the version again, but never an older one than the app has | [`site/packages.mjs`](../site/packages.mjs) |
| An app that fails only when the new key comes first was told that its library rejects the whole list | After a refusal the check tries the new key last too. If that works, the first step is to put the new key last. The app is still Not ready | [`src/check/run.mjs`](../src/check/run.mjs), [`advice.mjs`](../src/check/advice.mjs) |
| Reports showed "[local route]" for almost every page | They name the page without its query. Parts that look like a login, a key, an email address or a long random value are hidden | [`src/check/decide.mjs`](../src/check/decide.mjs) |

The README and the Home page now say that 2 of the 12 libraries failed only when the new key came first, and 1 of the 4 today.

## Why these rules

- **Same major version.** In the 137 tested releases of nine libraries, no fix was lost within a major version. Auth0 go-jwt-middleware lost it between 2.3.2 and 3.0.0. Before version 1.0, a new minor version counts as a new major version. A test now checks this rule against our own data.
- **New key first.** In all 191 library results, 14 fail only with the new key first and none only with the new key last. So the check still judges the harder order, and tries the other one only to explain a failure.

## Tried with real libraries

| App | Result |
|---|---|
| Python, python-jose 3.3.0 | Not ready. It works with the new key last, and the report says so |
| Python, PyJWT 2.4.0 | Not ready in both orders, and the report says so |
| A script that stops with "Missing DATABASE_URL" and prints a database address with a password | The error is shown, the password is not |

## Tests

New tests failed on the old code first. Then 166 of 166 tests and 11 browser flows passed on Linux. Two older tests changed their meaning on purpose: a plain page name may now appear in a report, and the second key list now has the new key at the end.

## Limits

- Hiding secrets works by their look and their name. It can miss one. The README says so.
- A short name in a page address, such as `/users/anna`, is shown.
- If an app remembers a refusal for more than 30 seconds, the other key order is not tested, and the report says that.
- Not run on Windows before the commit.
