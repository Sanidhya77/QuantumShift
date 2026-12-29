# Milestone 21 · First run on Windows and Docker Desktop

29 December 2026 · Codex · [gpt-6.3-astra, high](codex-usage.json) · implementation `4910e38`

The owner requested a new-user walkthrough including Docker Desktop and asked what the backend still needs. I used local clones outside the working tree because GitHub was behind. No push, redeployment or production app check was part of this milestone.

## First run

The initial checkout was `5d577d7`. I followed the local route in the [README](../README.md) in a temporary path containing spaces. I made three small synthetic project folders next to it. I used Windows, PowerShell 7.6.9, Node 24.13.0 and npm 11.6.2.

- The README said the scan needed no setup. All three scans stopped at a Node stack trace for missing `zod` before reading a single file. I found `npm ci --ignore-scripts` in the later web setup. After installing, the first npm scan completed but found no matching integration. The next scan identified PyJWT 2.4.0 and suggested an update.
- The local clone took 5.169 s. Adding fixture creation (0.144 s), three failed commands (0.234 s), installation (7.504 s), npm (0.849 s) and Python (0.638 s) gives 14.538 s of measured command time to the first actionable library finding. The stopwatch did not include reading or diagnosis. I did not measure continuous elapsed time on this first attempt.
- The first npm and Go projects used jsonwebtoken 9.0.2 by itself and golang-jwt/jwt/v5 5.2.1. Both returned 0 with no matching integration. I switched those fixtures to covered libraries to test the recommendations. A scan uses recorded library behavior. It does not install or run any of those projects.
- The unquoted `--env` assignments made PowerShell report “The command parameter was already specified” before Node ran. The example assumed a dev script that the checkout does not have. I combined the earlier sample with `--start` and saw the expected failure after restart (exit 2 in 4.599 s). I had to infer when to stop the web server and which folder should supply the dev command.
- Docker Desktop was installed but stopped. The CLI reported a missing Linux engine pipe. I started Docker Desktop and checked that the server answered. The README gave no complete launch command. After the first attempt I consulted CLI help and the sample source to determine the settings, container bind address, read-only mounts and cleanup command.

## Corrections and repeat

Two [regression tests](../test/scan.test.mjs) failed first. One reproduced the missing dependency. The other required an explicit distinction between no library match and a passing application check. I deferred loading the audit engine and issuer until needed. A scan and the next help command now run before installation. A real check without dependencies tells the reader to install from the lockfile and exits 1. The scan's JSON format and exit codes did not change.

I cloned `4910e38` into a second empty folder and ran the revised commands. A single stopwatch from the start of the local clone reached clone completion at 2.362 s, the first actionable result at **2.526 s** and all three scans at 2.915 s. The fixtures already existed and caches could be warm. These are machine timings from an automated walkthrough, not a user study or a controlled speed comparison.

| Input | Observed result | Exit |
|---|---|---|
| npm package-lock.json, node-jose 2.2.0 | Breaks. Suggests moving to jose | 2 |
| Python requirements.txt, PyJWT 2.4.0 | Breaks. Suggests 2.5.0 or newer | 2 |
| Go go.mod, go-jose/v4 4.1.9 | Works in the recorded comparison | 0 |
| Check before installing | Printed the installation command | 1 |
| Strict sample with automatic restart | Existing login refused after new key, 3.951 s | 2 |
| Both-signers sample with automatic restart | All six passed, 2.866 s | 0 |
| Sibling npm dev script with quoted custom settings | All six passed, 5.328 s | 0 |

The second lockfile install took 8.257 s. The sibling project was a disposable wrapper around the bundled sample that read the two custom setting names. The [revised walkthrough](../README.md#try-the-terminal-check) distinguishes a full checkout from the web ZIP. The GitHub npx path and Mac were outside this repeat.

## Docker Desktop

Docker Desktop 4.91.0, Linux engine 29.8.0, WSL 2.6.3. The [PowerShell example](../README.md#try-docker-desktop-on-windows) uses `--container`, `--start` and `--stop`. The Node 24.13.0 Alpine image took 38.571 s to pull initially. Its digest was `sha256:cd6fb7efa6490f039f3471a189214d5f548c11df1ff9e5b181aa49e22c14383e`. The CLI ran on Windows. A Linux container served the test page on host loopback port 33021. It read the temporary issuer through host.docker.internal on port 4310.

Both checks passed, in 12.164 s and 9.155 s excluding the pull. The six HTTP responses were 200, 200, 200, 200, 401 and 401 in order. For each unique sample name Docker events showed create, start, kill, die and destroy twice. No matching containers or listening ports remained. The engine stayed running because another container was active. No unrelated container was stopped.

## Backend scope

The [hosted backend](MILESTONE-20.md) already runs sample checks and the plan model. Private app checks use the local Node process. Docker is optional for a containerized app. The demo needs no additional database, public app endpoint or cloud VM. This walkthrough measured compatibility on one Windows host. It gives no traffic capacity guarantee for Netlify.

## Verification and cleanup

PowerShell passed 14 scanner tests, 77 app and site tests, and 5 demo tests. The ML-DSA-44 audit returned REVIEW (0). ML-DSA-65 returned the expected HTTP 431 block (2). Node printed its experimental Web Crypto warning. The full `npm test` run passed all 171 tests in 66.3 s with zero failures, cancellations or skips.

The two temporary local clones were clean. Automatic approval review blocked recursive removal of the disposable walkthrough directory under Windows TEMP. It remains outside the project along with the synthetic fixtures. The Docker image is cached locally. The usage export was taken during the request, so the implementation remains under `otherCommits` until a later export sees the end time.
