# Changelog

## Unreleased

### Added

- Shared QuantumShift links now include a title, description and a preview image of the violet cubes.
- **Made-up keys.** `check-app --unknown-keys` adds a key type, an algorithm and an elliptic curve that do not exist, and says if normal logins stop. It finds a [fault in joserfc 1.8.0](research/unknown-keys/README.md), a library that passes the six switch checks.
- **Stronger quantum-safe keys.** `--new-alg ML-DSA-65` or `ML-DSA-87` runs the checks with a larger key. The report says that a login signed with either never fits in one cookie.
- Both are also under **More settings** on the Check screen.
- **A test with a real login server.** We ran QuantumShift against [authentik 2026.11.1](research/authentik/README.md), which signs logins with ML-DSA. Changing its signing key locks people out at once, unless both keys are published first.
- **Your own login length.** `--login-length` and **More settings** set how long your real logins are.

### Changed

- **Test logins are as long as real ones.** They were short, so an app that keeps logins in a cookie could be Ready when its real logins would not fit. Such an app is now Not ready with ML-DSA-44 by default. The report says how long a login may be, so you can check yours.
- **The Switch page plays its own test.** "Will it hold?" now runs the plan test by itself when it scrolls into view, instead of showing three empty boxes until you press the button.
- **Tidier on a phone.** The page menu is one row you can swipe, instead of wrapping onto two lines, and both the menu and the Switch timeline fade at the edge so you can see there is more to swipe to.

## 0.2.0 · 1 January 2027

QuantumShift can now attack what it checks. It tries to break your public key and sends forged logins to a test copy of your app.

### Added

- **Docs page.** The cryptography QuantumShift uses, drawn to scale, who it helps, what others are building, the future plan and the papers behind it.
- **New NIST dates.** NIST moved its dates on 30 December 2026. Home and the key check now say RSA is deprecated after 2028 and not allowed for signing after 2032, and P-256 and Ed25519 stop after 2027.
- **Attack-test a key.** `check-key` and an **Attack a key** screen take a public key — PEM, JWK or JWKS — and say whether a login it signs could be forged, and whether it is quantum-safe. They factor close-prime and tiny-factor RSA keys, flag the ROCA fingerprint, short keys and well-known example keys, and when a key is broken they recover the private key and forge an admin login that verifies against the public key. A public key only is read; nothing is sent.
- **Attacks in the live demo.** The hosted demo breaks a weak sample key and forges an admin login with it. Its new sample, Old login service, falls for seven of the eight forged logins.
- **Forged logins.** `check-app --attacks` sends eight kinds of forged login to the app under test, and says which ones it let in. We also ran them against [all 27 libraries](research/library-attacks/README.md).

### Limits

- A key that is not broken by these attacks is not proven safe. They cover known weak keys only.
- The hosted demo attacks two built-in sample keys. To check your own key, use the local edition or the command line.

## 0.1.0 · 29 December 2026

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
