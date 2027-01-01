# Milestone 28 · Docs page and new NIST dates

1 January 2027 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.13.0

**The site now has a Docs page: the cryptography QuantumShift uses, who it helps, what others are building, the future plan and links to 18 papers. The dates on Home were out of date and are corrected.**

## Why

The owner asked what people in post-quantum work are building, which features could come next, and for a page with the papers, the cryptography and the plan.

## What changed

- [`site/docs.mjs`](../site/docs.mjs) draws the key, the signature and a whole login with one square for each byte. [`test/docs.test.mjs`](../test/docs.test.mjs) makes real keys and logins and compares them with the numbers on the page.
- The page is at `#/docs`. `#/future` and `#/papers` open it at those parts.
- NIST [moved its dates](https://csrc.nist.gov/News/2026/accelerating-cryptographic-algorithm-transition) on 30 December 2026. Home said 2030 and 2035. RSA-2048 is now deprecated after 2028 and not allowed for signing after 2032. P-256 and Ed25519 are deprecated now and not allowed for signing after 2027. The key check gives these dates too.

## Limits

- The features in the future plan are ideas. None is built.
- Web sources were read on 1 January 2027 through a reading tool, in copies saved on 25 to 31 December where it gave a date. They change quickly.
- Of the 18 papers, 15 come from the [December review](../research/full-text-review.md). JWTKey was read as a summary only.
- QuantumShift still tests ML-DSA-44 only. NIST recommends ML-DSA-65 by default.
