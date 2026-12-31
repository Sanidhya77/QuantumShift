# Can the eight forged logins trick any of the 27 login libraries?

Tested 31 December 2026 with Claude, not Codex · Claude Opus · Ubuntu 24.04, Node.js 24.13.0

**No current library accepted a forged signature.** We sent QuantumShift's eight forged logins to all 27 library integrations, in the December 2024 and December 2026 snapshots, with four key lists and both a careful and a careless integration — **4,652 forged logins, of which 3,764 attacked the signature itself. Every signature attack was refused by every library in every case.** The forged logins that did get in were never a broken signature: they were missing claim checks, above all the "not valid yet" (`nbf`) check that five libraries leave off by default.

This extends the [cross-library lockout study](../libraries/README.md), which asked whether a quantum-safe key *locks people out*. This asks the opposite: with the mixed key list in place, can an *attacker* get in? Same 27 integrations, same two snapshots.

## What was sent

The [eight forged logins](../../src/check/attacks.mjs) that `check-app --attacks` sends to a real app. Five attack the signature; three attack the claims:

| # | Forged login | What it breaks | Class |
|---|---|---|---|
| 1 | No signature (`alg: none`, and signature stripped) | RFC 8725 §3.2 | signature |
| 2 | Changed after signing | RFC 8725 §3.3 | signature |
| 3 | Public key used as an HS256 password (algorithm confusion) | RFC 8725 §3.1 | signature |
| 4 | Brings its own key in the `jwk` header | RFC 8725 §3.10 | signature |
| 5 | Points to the attacker's key list in the `jku` header | RFC 8725 §3.10 | signature |
| 6 | Made for another app (wrong `aud`) | RFC 8725 §3.9 | claim |
| 7 | From another issuer (wrong `iss`) | RFC 8725 §3.8 | claim |
| 8 | Not valid yet (`nbf` in the future) | RFC 7519 §4.1.5 | claim |

Each forged login is checked in a new process. Before and after, a genuine RSA login is sent and must be accepted, and a login signed by a stranger with the real key's name must be refused — otherwise a refusal below means nothing.

## Two ways to call a library

How safe an app is depends partly on the library and partly on how the app calls it. We ran each library two ways:

- **Named** — the app names RS256 as the only allowed algorithm wherever the library lets you, and our few lines check the audience and issuer. This is the documented, careful integration.
- **Bare** — no algorithm named, and no claim checks beyond what the library does by itself. This is the careless integration that the 2020 algorithm-confusion attacks assumed. Seventeen of the 27 can be called this way; the other ten require an algorithm, so "bare" does not apply.

Four key lists were used for each: RSA only; RSA with no `alg` on the key; RSA then the quantum-safe key; and the quantum-safe key first. **The attack outcomes did not change with the key order** — the order effect belongs to the lockout study, not here.

## The result: the signature always held

In **every** library, snapshot, integration and key order, all five signature attacks were refused. No "none", no algorithm confusion, no `jwk` or `jku` header injection got through. That is 3,764 forged signatures, all rejected.

The forged logins that succeeded, in the careful ("named") integration, December 2026 snapshot:

| Library | Language | Forged login accepted | Why |
|---|---|---|---|
| jwcrypto | Python | Not valid yet | `nbf` enforced only if you pass `check_claims` |
| json-jwt | Ruby | Not valid yet | does not check `nbf` |
| web-token JWT | PHP | Not valid yet | `nbf` checked only if you add `NotBeforeChecker` |
| jsonwebtoken | Rust | Not valid yet | `validate_nbf` defaults to `false` |
| node-jose | JavaScript | Not valid yet, wrong audience, wrong issuer | verifies the signature only; checks no claims at all |

Everything else refused all eight. The same five libraries behaved the same way in the December 2024 snapshot.

When the integration is careless ("bare"), the claim attacks spread, because the app no longer checks anything the library does not check for it: wrong-audience logins also got into Spring Security, Firebase PHP-JWT, json-jwt and web-token, and wrong-issuer logins into Firebase PHP-JWT, json-jwt and web-token. **The signature still held everywhere.** This is the honest shape of the risk: current libraries stop forged signatures on their own; they do not stop wrong-audience, wrong-issuer or not-yet-valid logins unless the app asks them to.

### The `nbf` misses are a default, not a bug

We switched the start-time check on for the five libraries and sent the same not-yet-valid login again. All five then refused it, and still accepted a genuine login and one that had already become valid. See [follow-up.json](follow-up.json). So the miss is a default-off setting (or, for node-jose, a library that checks no claims), not a verification flaw.

## The harness can catch a real signature bypass

To show these refusals are not just the harness being too weak to break anything, we aimed one real, published attack at a library known to be vulnerable: **CVE-2026-27962**, where Authlib before 1.6.9, called with `key=None`, trusts a public key embedded in the token's own `jwk` header. Against Authlib **1.4.0** (the 2024 snapshot) called that way, the attacker's self-signed token was **accepted** — the CVE reproduced. Against **1.10.0** (the 2026 snapshot), it was refused. The harness detects a genuine signature bypass when one is present; the clean results above are therefore evidence, not a blind spot. (This path needs the `key=None` call, which the normal key-list integration never makes, so the main matrix does not hit it.)

## Reproduce it

```sh
bash research/libraries/install.sh tmp/libraries      # same install as the lockout study
node research/library-attacks/run.mjs tmp/libraries > research/library-attacks/results.json
node research/library-attacks/follow-up.mjs tmp/libraries > research/library-attacks/follow-up.json
```

Needs the same toolchains as the lockout study: Node.js, Python, Go, Java 17 with Maven, Ruby, PHP with Composer, .NET 8 and Rust. The forged logins and keys are made for each run and stay in memory; nothing leaves the computer.

## Limits

- One common way to call each library, with its default settings, plus the "bare" variant. Other ways can give other results.
- The attacks target signature and basic claim handling. They are not a search for every library flaw: the NDSS 2026 fuzzing study below found classes we do not test (format confusion, resource-exhaustion DoS).
- "Not valid yet" is one claim; expiry was already covered by the lockout study's controls, where every library refused an expired login.
- Linux only, one run. The lockout study's Windows repeat covered six readers; this attack matrix was not repeated on Windows.

## Related work

Our result agrees with the published picture; it is an independent reproduction, not a first.

- **Tim McLean, Auth0 (2020)** documented the `none` and RSA/HMAC-confusion attacks that libraries have since fixed. We confirm they are fixed: both were refused everywhere, in both snapshots.
- **"Token Time Bomb", NDSS 2026** (Yang et al., Tsinghua / NUDT) fuzzed 43 JWT libraries across 10 languages and found 31 flaws (20 with CVEs), concentrated in format confusion and denial of service, with algorithm confusion rarer — consistent with our finding that signature and algorithm handling is now solid while other areas are weaker. They also note that only some libraries auto-check `exp`, matching our `nbf` result.
- Current signature-bypass CVEs exist where an app misconfigures a library, e.g. **CVE-2026-27962** (Authlib `jwk`-header injection with `key=None`, reproduced above) and **CVE-2026-25537** (the Rust `jsonwebtoken` crate skipping a wrong-typed `nbf`/`exp`). These need the specific misconfiguration, which a careful integration avoids.
