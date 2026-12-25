# Milestone 11 · Check your own app

Work done 23 December 2026 with Claude, not Codex · Claude Opus 5.6 · effort setting not shown to the owner

**QuantumShift can now test a real app on your computer and say whether adding a quantum-safe key would lock people out.** Until now it tested only its own synthetic service.

![The Check screen after a run on a sample app](site-check.jpg)

## Why Claude

The owner used only Codex for Milestones 1 to 10. On 23 December they chose Claude for the design and this part, because using only Codex is not required and they were advised to use more than one tool. They may use Codex for later parts.

## What was built

| Part | Files |
|---|---|
| Test keys and logins, six checks, results in plain words | [`src/check`](../src/check) |
| Six sample apps and one in Python | [`examples/apps`](../examples/apps) |
| Command line | `node cli.mjs check-app` |
| Local site with Home, Check, Fix and Switch | [`src/site.mjs`](../src/site.mjs), [`site`](../site) |
| Saved report as HTML without scripts, or JSON | [`src/check/report.mjs`](../src/check/report.mjs) |

The rollback dashboard, its commands and the read-only agent work as before. The two local servers now share their safety checks in [`src/local-http.mjs`](../src/local-http.mjs).

## Results for the sample apps

HTTP answers with "accept both" chosen. The tests in [`test/check-app.test.mjs`](../test/check-app.test.mjs) hold these values.

| App | RSA before | RSA after | Quantum-safe | Larger | Expired | Fake | Verdict |
|---|---|---|---|---|---|---|---|
| `both.mjs` | 200 | 200 | 200 | 200 | 401 | 401 | Ready |
| `rsa-only.mjs` | 200 | 200 | 401 | 200 | 401 | 401 | Not ready |
| `strict.mjs` | 200 | 401 | 401 | 401 | 401 | 401 | Not ready |
| `small-headers.mjs` | 200 | 200 | 431 | 431 | 401 | 401 | Not ready |
| `careless.mjs` | 200 | 200 | 200 | 200 | 200 | 200 | Not ready |
| `keeps-old.mjs` | 200 | not sent | not sent | not sent | not sent | not sent | Not proven |

## The mistake this milestone made and corrected

The first version (`5dab52a`) began the checks as soon as the app had **fetched** the new key list. A review of false passes then found three cases that wrongly gave Ready:

1. An app fetches the new list, fails to read it and quietly keeps the old one.
2. The same app would break at its next restart, and the run never showed it.
3. Another program fetches the list, and the app being checked never does.

Each was written as a failing test first. The new list now also holds a spare RSA key. The checks go on only when the app accepts a login signed with that key, or stops accepting the first RSA key. Until then, the run waits and asks for a restart. A closed app during that restart does not count as an answer.

## The same fault in a real library

The first case looked unlikely until the check ran on an app that is not JavaScript. A small Python app with [PyJWT](../examples/apps/python-app.py) was tested with "Not yet" chosen, on Python 3.13 and Linux.

| PyJWT | With no restart | Restarted during the wait |
|---|---|---|
| 2.3.0 | Not proven. It fetched the new list and kept using remembered keys | Not ready. Every login got 401 |
| 2.4.0 | Not tested | Not ready. Every login got 401 |
| 2.5.0 | Ready | Not needed |
| 2.15.1 | Ready | Not needed |

So a running app would look healthy after the new key is published, and lock everyone out at its next restart. The first version of this check was run on PyJWT 2.3.0 as well, and wrongly said Ready.

## Tests

- 100 of 100 tests passed on Linux with Node 24.24.0. That is 57 earlier tests and 43 new ones.
- Five browser flows passed in Chromium: sample to report to plan, waiting and stopping, setup problems, keyboard only without motion, and widths of 390 and 320 pixels. Run them with [`site.browser.mjs`](site.browser.mjs).
- The browser flows also fail on any script error, blocked style or request to another computer.

## Limits and unknowns

- Not run on Windows or in CI yet. CI is configured for both but needs a public repository.
- Containers, cookies, elliptic-curve logins and apps with several processes are not tested.
- The six JavaScript samples and their expected results were written by the same tool that wrote the check.
- "Likely cause" is a guess from HTTP answers.
- The facts on the Home page were read at their sources on 23 December 2026. Check them again before release.
- The switch times are arithmetic from two numbers. They were not tested on a real service.
