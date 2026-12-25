# Milestone 06 · Request size and key identity

19–21 December 2026 · Windows · Node 24.13.0 · jose 6.3.1 · Codex gpt-6.3-astra, effort high, [from Codex’s own records](codex-usage.json)

[Dashboard instructions](../README.md#check-request-size-and-key-identity) · [Q3 screenshot](request-size.png) · [Q4 screenshot](key-identity.png) · [Compatibility tests](../test/compatibility.test.mjs)

The owner requested the two remaining research views. Codex used the project's saved request shapes and session matrix to build local, repeatable checks. Each dialog exports its own redacted JSON. The main rollback verdict and history stay unchanged.

| Commit | Work and evidence |
|---|---|
| `5ec53ee` | Added the loopback [HTTP fixture](../src/request-size.mjs), [key comparisons](../src/key-identity.mjs), strict local API and four tests. Reproduced all 324 saved byte counts and HTTP outcomes. |
| `e64576a` | Added two navigation entries, request profiles, path comparisons, the three snapshot cases and JSON downloads. The first small-screen review showed that scrolling could hide Close and Export. Kept both controls visible around the scrolling content and shortened the mobile table heading. |

## Q3 · Where the request stopped

The [earlier study](../research/moltworker/README.md) used upstream code. This dashboard uses a local reference handler with synthetic names, signed tokens, a fixed issuer, three URL shapes and an adjustable Node HTTP/1.1 parser budget. JOSE and the identity check run only when the request reaches the handler. The clock and request profiles are modeled.

With 32 three-byte characters and a limit of 8,000 bytes, the ML-DSA-44 assertion and cookie carried the same token. Serialized header lines used 7,961 bytes. The fixture's parser count combined 7,917 bytes of field names and values with the URL.

| URL | Parser bytes | Observed | Authentication |
|---|---:|---|---|
| Root | 7,918 | HTTP 204 | Accepted |
| Short path | 7,925 | HTTP 204 | Accepted |
| Deep link | 8,030 | HTTP 431 | Never reached |

The single-assertion deep link used 4,255 parser bytes and returned 204. Wrong audience and expiry then returned 401 for their respective JOSE reasons. This comparison changes no forwarding policy. The gateway owner must establish whether a duplicate credential is required on that hop.

The regression suite compared nine profiles, two algorithms, three credential arrangements, three paths and two limits against the [saved CSV](../research/moltworker/evidence.csv). All 324 matched. Counting fields and URL also predicted all 324, including seven 431 responses. No detection advantage over that rule is claimed. The 8,030-byte boundary blocked at equality and passed at 8,031. The campus ML-DSA-65 audit remains a separate 4,096-byte case.

## Q4 · Which sessions survived refresh?

The [original experiment](../research/verification-first.md) deliberately replaced the signer under the same key ID. Codex compared public-key thumbprints in memory and tested three sessions at second 64. Two were issued by the original signer at 61 and 63 s. A third came from the next signer at 63 s. The simultaneous issuance isolates the identity change.

| Scenario | Original snapshot | Fresh snapshot | Explicit refresh | Verdict |
|---|---:|---:|---:|---|
| Reused ID with changed key | 2/3 | 1/3 | 1/3 | Blocked |
| Retained signing key | 3/3 | 3/3 | 3/3 | Ready for review |
| Distinct IDs with both keys in the next snapshot | 2/3 | 3/3 | 3/3 | Blocked while a required verifier still has the old snapshot |

A public-key comparison independently detected the reused-ID conflict. The session matrix shows which logins changed. The distinct-ID case still requires evidence of readiness before new issuance. The snapshots are supplied explicitly. No propagation interval, real issuer or production access was measured.

## Checks and release status

- `npm test` passed 36/36. A separate `node --test test/demo.test.mjs` run passed the five original tests. ML-DSA-44 returned REVIEW. ML-DSA-65 returned BLOCKED with the expected HTTP 431.
- The [Chromium check](dashboard.browser.mjs) exercised both JSON downloads, input changes, stale evidence, history isolation, keyboard close, desktop and narrow views including dark mode. The final run recorded no console errors. The local dashboard returned the default size review `e614a61be09f651f9d27` and identity review `206e9687e11eb9d95818` after restart.
- Q3 and Q4 accept only bounded synthetic inputs. They do not accept user credentials or URLs, write policies, create offline ZIPs or deploy. No public release or submission occurred.
