# Milestone 16 · Work with the apps people really run

Work done 25 December 2026 with Claude, not Codex · Claude Opus 5.6 · effort setting not shown to the owner

**QuantumShift can now scan a project for login libraries that would break, and check apps that use cookies, other keys, Docker or several processes. It can also start and restart the app by itself.**

## Why

The owner asked to make the backend useful for people. The README listed what the check could not do: cookies, ES256, containers and several processes. Together these exclude many real apps. The check also needed setup before it gave any answer.

## What changed

| Part | What it does | Files |
|---|---|---|
| Project scan | Reads lock files in eight languages, names the libraries that break and the version to update to | [`site/packages.mjs`](../site/packages.mjs), [`src/scan`](../src/scan/command.mjs) |
| The release that fixed each library | 137 releases installed and tested, so the advice has a version number | [Table](../research/libraries/README.md#which-release-fixed-it), [results](../research/libraries/releases.json) |
| Other keys | RS384, RS512, PS256, ES256, ES384 and EdDSA beside RS256 | [`src/check/issuer.mjs`](../src/check/issuer.mjs) |
| Cookies and other headers | Also fails a login that is too big for a browser cookie, which the app itself cannot show | [`src/check/target.mjs`](../src/check/target.mjs) |
| Several processes | Sends each login often enough to reach them all, and finds copies that disagree | [`src/check/run.mjs`](../src/check/run.mjs) |
| Docker | Serves the test keys on Docker's own network too | [`src/check/issuer.mjs`](../src/check/issuer.mjs) |
| `--start` | Starts the app with the test settings, restarts it for the new key and stops it at the end | [`src/check/start.mjs`](../src/check/start.mjs) |

The site offers the same choices under More settings, and reads package files on Home without sending them anywhere. It cannot start an app, because a web page should not be able to run commands.

## Results with real apps

| App | How it ran | Result |
|---|---|---|
| Flask with PyJWT 2.4.0 | gunicorn, four processes | Not ready: every login refused after the restart |
| Flask with PyJWT 2.10.1 | gunicorn, four processes | Ready for the new key in the list |
| The same app with ES256 and the login in a cookie | gunicorn, four processes | Ready for the new key in the list |
| `cached.mjs` | Node cluster, four processes | Ready |
| `keeps-old.mjs`, not restarted | Node cluster, four processes | Not proven, as it should be |
| `both.mjs` and `cached.mjs` | Docker, node:24-slim | Ready |
| `strict.mjs` | Docker, node:24-slim | Not ready |

The Docker runs used this command, with other names and ports for each app:

```sh
node cli.mjs check-app --container --url http://127.0.0.1:3000/api/me --start "docker run --rm --name qs --add-host host.docker.internal:host-gateway -v /path/to/QuantumShift:/app:ro -w /app -p 127.0.0.1:3000:3000 -e HOST=0.0.0.0 -e JWKS_URL -e ISSUER -e AUDIENCE node:24-slim node examples/apps/both.mjs" --stop "docker stop qs"
```

To see if repeated logins reach every process, 100 runs were counted for two, four and eight gunicorn processes. None missed a process. A server that shares its work less evenly could.

## Mistakes found and fixed

- **Docker opens the port before the app is up.** The first version took a dropped connection for an answer and stopped. Now only a real HTTP answer counts.
- **Node hides Docker's network while no container runs.** The test keys were then not reachable from the container. Docker is now asked for its address.
- **A crash was called "accepts fake logins".** If an app answered a fake or expired login with an error, the report gave the wrong headline. This was there since Milestone 11. It now says that the app fails on a login that it should refuse.
- **Moving up can bring the fault back.** Auth0's Go middleware works in 2.3.2 and fails again from 3.0.0 to 3.4.0. The scan therefore names a fix in the same major version.

- **The scan ignored exact versions in package.json.** Without a lock file, `"node-jose": "2.2.0"` was reported as "no exact version". It is now judged. Ranges such as `^2.2.0` still are not.
- **After a scan with npx, the printed next command could not work.** It named a file that the user does not have. It now prints the npx form. Both were found by trying the scan as a new user, from the public copy.

## Tests

- 135 of 135 tests passed on Linux with Node 24.13.0, and ten browser flows passed in Chromium.
- New tests cover one broken process among four, a cookie that is too large, every kind of key, the start and restart, and 16 kinds of package files.

## Limits and unknowns

- Docker Desktop on Windows and Mac is not tested, and neither is `--start` with a real app on Windows. Its tests run there in the GitHub workflow.
- The scan compares versions. It cannot see if an app uses the library to check logins.
- An untested version between two tested ones that gave the same answer is given that answer, and the scan says so on the command line.
- A login split over several cookies is not tested.
