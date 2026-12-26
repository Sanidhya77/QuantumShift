# Independent compatibility repeat · Milestone 18

Frozen before the repeat on 26 December 2026. The comparison target is [the recorded matrix](../results.json) at `9ccaa3e`. The author could see that matrix. This is a separate implementation with known expectations.

| Reader | December 2024 column | December 2026 column | Reason to include |
|---|---|---|---|
| node-jose | 2.2.0 | 2.2.0 | Both orders refused, same release twice |
| python-jose | 3.3.0 | 3.5.0 | Refusal only with the new key first |
| jwcrypto | 1.5.6 | 1.6.4 | Both refused, then both worked |
| jose | 5.9.6 | 6.3.1 | Both worked, two major versions |
| jsonwebtoken with jwks-rsa | 9.0.2 with 3.1.0 | 9.0.3 with 4.1.0 | Both worked, separate resolver and verifier |
| PyJWT | 2.10.1 | 2.15.1 | Both worked, Python remote key reader |

This purposive sample balances three affected and three unaffected older rows using the two locally available scripting runtimes. The six names represent 12 edition observations and 11 distinct reader versions or pairs. Retain both observations even when a version repeats. No inference about prevalence beyond this sample.

## Fixed method

1. Inspect library-maintainer guidance for each reader. Use its full key-set interface or documented remote resolver, without manually selecting a key first. Test ordinary RS256 signature continuity. The ML-DSA-44 key is only a published public key.
2. Use separate installations with checked versions. Independently generate disposable RSA keys and an ML-DSA-44 public key per edition. Keep the issuer, audience, subject, key IDs and signed inputs constant across orders within an edition. Serve public lists only on loopback. Keep signed inputs in memory.
3. Run each input in a fresh process. For each reader and edition try RSA alone, RSA followed by ML-DSA-44 and the reverse order. For **each** list try both a valid synthetic login and a comparison signed by a different disposable RSA key under the same ID. Expect 72 checks, including 36 comparisons. A refused comparison on a broken list alone does not establish verification.
4. Require a successful RSA-only baseline, rejection of the RSA-only comparison and no accepted comparisons. Installation, transport, process, malformed output, version or unexpected runtime failures are inconclusive. Record only bounded outcomes. Fail the run on missing observations, inconclusive controls or disagreement.
5. Only after measurement compare both valid mixed-order answers, version and classification against each recorded row. Report raw control counts, discrepancies and limitations. Recount all 27 rows separately using their recorded booleans. Preserve original evidence files and investigate mismatches before drawing conclusions.

This is a cold-reader test. It measures neither live sessions, cache refresh, production behavior nor ML-DSA signature support. No migration is staged.
