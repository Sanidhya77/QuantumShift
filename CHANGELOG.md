# Changelog

## 0.1.0 · Unreleased

QuantumShift checks whether publishing a new login key could lock people out while the app still uses RSA. [Try the hosted sample](https://quantumshift.netlify.app/#/check) or [check a test copy locally](README.md#check-your-own-app).

### Added

- **Project scan.** Compare package files against results for 27 login libraries across eight languages. The [GitHub Actions example](examples/github-actions/quantumshift.yml) can flag a known failure on a pull request.
- **Six login checks.** Test an existing login before and after adding ML-DSA-44, then check a quantum-safe login, a large request, expiry and signature verification. Run the checks from the web app or the CLI. With `--start`, QuantumShift restarts the test app after adding the key.
- **Switch planner.** Enter the key cache time and login lifetime. Compare the proposed schedule with two alternatives using real test keys, twelve model apps and a simulated clock.
- **Rollback review.** Follow a failed login through the [key fetch timeline](README.md#open-the-rollback-dashboard), compare the original plan with a retest and [export an offline replay](README.md#replay-a-review-without-the-checkout). The Codex skill and read-only MCP server can explain the bundled example.

### Findings that shaped the checks

In the December 2024 snapshot, **12 of 27** library integrations refused an existing RSA login. **2 of the 12 libraries failed only when the new key came first.** The other ten failed in both orders. In the December 2026 snapshot, four integrations were affected, one only with the new key first. [See the evidence and independent repeat](challenge/EVIDENCE-PACK.md).

A test app could fetch the new key list and keep using its old keys. QuantumShift now checks whether the app actually adopted the list. If adoption remains uncertain, the result stays unproven.

### Limits

- A version match is a clue. A passing app check covers one page of one test copy. With multiple processes, the check cannot prove that every process answered.
- The hosted demo runs disposable samples. Use synthetic inputs and the local edition for your own app. The switch planner models the timings you supply.
- The [pull request example](README.md#run-it-on-every-pull-request) pins a public revision that predates the local npm alias and Go replacement fixes.
