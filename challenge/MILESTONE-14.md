# Milestone 14 · Test the plan before you follow it

Work done 24 December 2026 with Claude, not Codex · Claude Opus 5.6 · effort setting not shown to the owner

**The Switch screen can now test its own plan. For a 10 minute key list and a 30 minute login, the plan refused none of 2,424 logins. The same plan refused 54 when the apps remembered the list for 20 minutes, and 624 when nobody waited.**

![Three walls of squares. The first has no refused login. The second has a small red corner after the switch. The third has a large red block after all three steps happen at once.](site-plan-test.jpg)

## Why

The owner asked to go on with whatever was left. "Test this plan" was the one screen feature in the [build brief](../design/BUILD_BRIEF.md) without code. Until now the page gave three times and nobody could see if they were right.

## How it works

| Part | What it does | Files |
|---|---|---|
| The model apps | Twelve apps check real RS256 and ML-DSA-44 logins with jose, the same library as the sample apps. Each read the key list at a different time. Two hold an old list for as long as possible. | [`src/plan/model.mjs`](../src/plan/model.mjs) |
| The moments | The first and last second of each of 50 columns, one second before each change and the change itself, and the last second of the last RSA login. | [`src/plan/rehearsal.mjs`](../src/plan/rehearsal.mjs) |
| Four logins each time | A new login, the oldest one that is still valid, one that has just expired, and a fake one signed with the RSA key. | [`src/plan/model.mjs`](../src/plan/model.mjs) |
| The walls | One square for each app and column. The bottom row shows how long a fake RSA login would work. | [`site/trial.mjs`](../site/trial.mjs) |

The clock runs fast inside a separate worker only. The keys never leave it. If the times change, the old result disappears. **Save plan** includes the result only if it belongs to the times on the page.

The Switch screen also warns when an app needed more than three seconds to use the new key list in the last check. Such an app may have passed only because somebody restarted it, and then waiting alone does not help it.

## Mistakes found and fixed

- **The first version of the test was too kind.** It missed a switch two seconds early, and an RSA key removed before its last login expired. A test with deliberately early plans showed both. The missing seconds are now tested.
- **A slow reader could lose a row**, and the test then never ended. A test showed it first.
- **Milestone 13 broke the Switch screen.** It stacked the three steps, which should stand side by side. The browser flow now checks this.

## Tests

- 110 of 110 tests passed on Linux with Node 24.24.0. Seven of them cover the new engine, including the shortest and longest times.
- Eight browser flows passed in Chromium. The new one stops a test, runs it again, saves the plan, changes a time and checks that the old result is gone.
- Checked by eye at 1536 by 730, 390 by 844 and 320 by 568, and with Reduce Motion on.

## Limits and unknowns

- It tests the plan, not the owner's app. The page says so.
- All model apps use jose and read the list again on time. Real apps may read it late, or only when they restart. The check in [Milestone 11](MILESTONE-11.md) finds those.
- Clocks agree in the model. Real servers can differ, so the page advises a few extra minutes.
- Not run on Windows or in CI by the tool that made it.
