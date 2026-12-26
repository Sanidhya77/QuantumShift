# Next tasks for Codex

Written 25 December 2026 with Claude, updated on 26 December after Claude checked milestones 17 and 18. Each task names an effort and a reason. Start a new Codex chat in this folder for each one, set the effort first, and paste the text.

After each task, Codex records its own settings:

```sh
node challenge/codex-usage.mjs > challenge/codex-usage.json
```

## Done

- **Run everything on Windows:** all tests passed in PowerShell in [milestone 17](../challenge/MILESTONE-17.md) and [18](../challenge/MILESTONE-18.md). Docker Desktop is still open, see task 2.
- **Review the new code as an attacker:** [milestone 17](../challenge/MILESTONE-17.md).
- **Repeat the library test:** [milestone 18](../challenge/MILESTONE-18.md).

## 1. Repair what the review made harder to use · medium effort

*Reason: four small, known problems with exact examples. The hard thinking is done, but the tests need care.*

> Read AGENTS.md and challenge/MILESTONE-17.md. The review closed real gaps, but four changes made the tool harder to use. Keep every protection from milestone 17. For each point write a failing test first.
>
> 1. **A failed start gives no reason.** Make a file crash.mjs that throws Error('Missing DATABASE_URL') and run `node cli.mjs check-app --url http://127.0.0.1:3111/api/me --start "node crash.mjs"`. It only says "Check its local logs", but the output was thrown away, so there are no logs. When the app does not start, or does not start again, print its last 20 lines with anything that looks like a login or key removed. Keep the output hidden when the start works.
> 2. **The scan answers Unknown for every newer release.** jose 6.3.2 and PyJWT 2.15.2 are Unknown, because the newest tested versions are 6.3.1 and 2.15.1. In the 137 tested releases no library broke again within one major version (Auth0 go-jwt-middleware broke again between 2.3.2 and 3.0.0). So answer "Works", marked as inferred, for a newer release of the same major version, and Unknown for a newer major version. Also name the version that fixes the problem again when an older version is Unknown, for example PyJWT 1.7.1 and 2.4.1.
> 3. **The advice is wrong when only the order matters.** An app that refuses the list only when the new key is first is told that its library rejects the whole list. Test both orders. If the app works with the new key last, say so, and give that as the quick fix: publish the new key last, then update the library. Such an app is still not ready.
> 4. **The report does not say which page was tested.** /api/orders is shown as "[local route]", so two reports can't be told apart. Show the path without its query, and hide only the parts that look like a login, a key or a long random value.
>
> Then correct two sentences. README.md and the libraries part of site/index.html say that 12 of 27 refused a normal login. Add that 2 of the 12 did so only when the new key came first. Run npm test in PowerShell. Record your model, effort, failures and commits in a new milestone and in challenge/EVIDENCE.md. Commit. Do not push.

## 2. Try it as a new user · medium effort

*Reason: many steps, but each one either works or does not.*

> Read AGENTS.md. Act as a developer who has never seen this project. Work in a new empty folder outside this one, with a fresh clone of this local folder, because GitHub may not have the newest commits yet. Follow README.md only, word for word. First run the scan on three small projects that you create: npm, Python and Go. Then check an app with `--start`, and one in Docker Desktop with `--container`, `--start` and `--stop`. Write down the time to the first useful result, every place where you had to guess, and every message that did not say what to do next. You are not a real new user, so do not call the time a user study. Fix the README and the messages where you got stuck. Record everything, also what you could not test, in a new milestone and in challenge/EVIDENCE.md. Commit. Do not push.

## 3. Let teams run the scan on every change · low effort

*Reason: a short example from commands that already exist.*

> Read AGENTS.md and the scan part of README.md. Add a short section "Run it on every pull request" with a GitHub Actions example that runs the scan with a fixed version and stops when a library breaks. Use the exit codes that exist. Explain in one sentence what exit 0, 1 and 2 mean there. Test the same commands locally on one project that breaks and one that works. Commit. Do not push.

## 4. Prepare the release text · low effort

*Reason: short writing from facts that are already in the folder.*

> Write CHANGELOG.md for version 0.1.0 and a two minute walkthrough script in challenge/WALKTHROUGH.md. Use only facts from README.md and challenge/EVIDENCE-PACK.md. Say that 2 of the 12 libraries failed only when the new key came first. Check every link in both files. Do not publish anything. Commit.

## Later, after the first release

- Publish the package on npm, so that people can type `npx quantumshift scan`. The owner needs an npm account for this.
- Test the newest library releases every week in a GitHub workflow, so that the scan stays correct.
- Logins split over several cookies, and the larger ML-DSA-65 and ML-DSA-87 keys.
