# Milestone 27 · Attack-test all 27 login libraries

31 December 2026 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.13.0

**The lockout study asked whether a quantum-safe key shuts real users out. This asks whether it lets an attacker in. We sent QuantumShift's eight forged logins to all 27 library integrations, in both snapshots — 4,652 forged logins. No current library accepted a forged signature. The only forged logins that got through were missing claim checks, chiefly the "not valid yet" (`nbf`) check that five libraries leave off by default.**

## Why

The owner asked to keep making QuantumShift stronger as cyber security work and to explore what more we can do. The attack code (`--attacks`) and the 27-library matrix already existed but had never been run together: the attacks had only been tried against one library (jsonwebtoken) and the matrix only measured lockout. Running every attack against every library turns two separate pieces into one result and a short technical report.

## What changed

- [`research/library-attacks/run.mjs`](../research/library-attacks/run.mjs) reuses the installed libraries and the forged logins to send all eight attacks to each of the 27 integrations, in both snapshots, with four key lists and two integration styles (algorithm named / left bare).
- [`research/library-attacks/follow-up.mjs`](../research/library-attacks/follow-up.mjs) answers the follow-up questions: the five `nbf` misses refuse correctly once the check is switched on, and the harness reproduces a real signature-bypass CVE (Authlib `jwk`-header injection, CVE-2026-27962) in the 2024 snapshot that is fixed in the 2026 one.
- The per-library checkers in [`research/libraries`](../research/libraries) gained a `BARE`/`START_TIME` switch so the same code can run the careful and the careless integration; the lockout study's default behaviour is unchanged.
- [`research/library-attacks/README.md`](../research/library-attacks/README.md) is the write-up with the table, the method and the limits.

## What it shows, and what it does not

- Every library refuses every forged signature: no `none`, no algorithm confusion, no `jwk`/`jku` header injection, in any snapshot, key order or integration. That is 3,764 forged signatures refused.
- The misses are claim checks the integrator must enable — `nbf` above all — and node-jose, which checks no claims at all and is unmaintained.
- It is not a search for every library flaw. The NDSS 2026 fuzzing study found classes we do not test (format confusion, resource-exhaustion DoS). This is a targeted test of signature and basic claim handling, matched to what published surveys report.

## Limits

- One common way to call each library plus a bare variant; other call styles can differ.
- Linux only, one run; not repeated on Windows.
- Our library-lockout and this library-attack result are independent reproductions that agree with earlier surveys (Auth0 2020; NDSS 2026). Not a first.
