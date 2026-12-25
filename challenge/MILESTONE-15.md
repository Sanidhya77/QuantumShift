# Milestone 15 · How common is this problem?

Work done 25 December 2026 with Claude, not Codex · Claude Opus 5.6 · effort setting not shown to the owner

**We tested 27 login libraries in 8 languages. With versions from December 2024, 12 refused a normal login after a quantum-safe key was added. With the newest versions, 4 still did.**

![The Home page section. Each library is a small wall of squares. The walls of the libraries that refused the login have fallen and are red.](site-libraries.jpg)

## Why

The owner asked what else could be important and to do it. Until now the project had one real case, two old versions of PyJWT. A reader could fairly ask if anything else breaks. The owner's main aim is value for people who must add these keys, and a list of libraries with a way out for each is useful even without the tool.

## What changed

| Part | What it does | Files |
|---|---|---|
| The library test | Installs each library in two versions and checks four logins with each, two of them controls | [Method, results and limits](../research/libraries/README.md) |
| "12 of 27 login libraries broke" on Home | Each library is a small wall, and those that refused the login fall. Choosing one says what to do. The page reads the measured file. | [`site/libraries.mjs`](../site/libraries.mjs), [`site/library-help.mjs`](../site/library-help.mjs) |
| The report | When the new key stops every login, the Fix screen now links to this list | [`site/fix.mjs`](../site/fix.mjs) |
| Codex settings | Read from Codex's own session files instead of "unknown" | [`codex-usage.mjs`](codex-usage.mjs), [record](codex-usage.json) |
| For the judges | One page with the eight stages, who built what, and results that went against us | [Evidence pack](EVIDENCE-PACK.md) |
| Next steps | Four tasks for Codex, each with an effort and a reason | [Codex tasks](../design/CODEX_TASKS.md) |

The facts about RSA on Home were checked again. NIST still announces a stricter timeline and has not published it, so nothing changed.

## Choices and corrections

- **Two versions of each library, chosen by date.** The first run had only today's versions. Many apps run older ones, so the newest release of 24 December 2024 was added for every library, not only for those likely to fail.
- **Order matters for two libraries.** The first results called python-jose simply broken. The detail showed that it fails only when the new key comes first, so it has its own answer.
- **Two of the test programs were wrong at first,** for express-oauth2-jwt-bearer and json-jwt. The control login failed, so the result was "not proven" and not "broken". Both were corrected and run again.

## Tests

- 117 of 117 tests passed in a fresh copy on Linux with Node 24.13.0, after `npm ci`. New ones compare the numbers on the page with the measured file, check every link between the notes, and check that no text is copied from a Codex session.
- Nine browser flows passed in Chromium on Node 24.24.0. The new one counts the fallen walls for both versions and opens an answer with the keyboard.
- A small app with Authlib 1.10.0, the newest version, got "Not ready" from the QuantumShift check. So the tool finds this fault in a library that is current today.
- The files and their history were searched for private keys, tokens, home folders and private papers. None were found. Links to private PDF files now point to the publishers.

## Limits and unknowns

- The library test ran on Linux only, with one common way to use each library.
- Not run on Windows or in CI by the tool that made it.
