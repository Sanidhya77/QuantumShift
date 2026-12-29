# Milestone 22 · GitHub Actions for a consumer project

29 December 2026 · Codex · [gpt-6.3-astra, high](codex-usage.json) · implementation `992de12`

The owner chose the [planned pull request integration](../design/CODEX_TASKS.md) and asked for continued challenge evidence and local Git history. The task specified a fixed version, the existing scanner exit codes, local tests and no push.

## What a team gets

The [README instructions](../README.md#run-it-on-every-pull-request) link to a [copyable workflow](../examples/github-actions/quantumshift.yml). Teams put it in their own repository as `.github/workflows/quantumshift.yml`. A failing job can block merging when the team makes **QuantumShift library scan** a [required status check](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches#require-status-checks-before-merging). The existing [QuantumShift regression workflow](../.github/workflows/verification.yml) remains separate.

I checked the public GitHub branch before choosing a version. It was 18 commits behind the starting checkout. Pinning the newer local code would have left other projects unable to fetch it. I fetched [fa2481b](https://github.com/Sanidhya77/QuantumShift/commit/fa2481b166954db816740e11dd7857d3c9cf685f) by its full hash into an isolated directory and verified HEAD. That revision loads dependencies even on a scan. The job uses Node 24.13.0 and installs the scanner from its lockfile with lifecycle scripts disabled. The dependency-free local scan from milestone 21 needs no such install.

The workflow uses read-only contents access and [separate checkout folders](https://github.com/actions/checkout#checkout-multiple-repos-side-by-side). Neither checkout saves credentials. Both actions and the scanner use [full commit pins](https://docs.github.com/en/actions/reference/security/secure-use#using-third-party-actions). The job installs nothing from the proposed app. It sends the scan JSON through a local summary that prints counts, library labels and outcomes. The [Bash pipeline](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idstepsshell) preserves a nonzero scan exit even when the summary succeeds.

## Local evidence

On Windows I checked the YAML with actionlint 1.7.12, verified the two action tags against GitHub and read their input definitions. I parsed the YAML and ran its two exact `run` blocks in Git Bash with Node 24.13.0. The scanner installed 96 packages. Each case below used synthetic files in the sibling `project` folder.

| Input | Logged result | Exit |
|---|---|---|
| `requirements.txt` with `PyJWT==2.4.0` | LOCKS_OUT PyJWT | 2 |
| Same file with `PyJWT==2.5.0` | KEEPS_WORKING PyJWT | 0 |
| An unlisted package | One file read, zero matches | 0 |
| No supported package file | Zero files read | 1 |
| `go.mod` with `github.com/micahparks/keyfunc/v3 v3.6.1` | DEPENDS_ON_ORDER golang-jwt with keyfunc | 2 |
| Same Go file and a lockfile with a synthetic file source for jose | The Go result and UNKNOWN jose. The source marker stayed out of the summary | 2 |

The job uses the existing exit policy. A zero exit can include skipped files, unknown versions or no matches. A version match alone cannot establish application readiness. The public pin predates the local npm alias and Go replacement fixes. Recheck those cases and advance the pin when the reviewed changes become public.

The separate PowerShell `npm test` run passed all 171 tests in 87.1 seconds with no failures, cancellations or skips. Node printed its experimental ML-DSA warning.

This is a local test of the workflow commands. No pull request, hosted runner, merge rule, push or deployment was used. Temporary fixtures and tooling are under ignored `tmp/`. The usage export is a snapshot taken while this request is active. A later export can associate its local commits with the completed interval.
