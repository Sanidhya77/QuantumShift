# Can we roll back a signing change without breaking logins?

**QuantumShift research review · 17 December 2026 · 15 papers, 248 PDF pages**

## Decision in brief

The best candidate for a one-month project is a local test that answers **“If we undo this change now, which requests will each API accept, and does that match our policy?”** Give the user the first failing request and a replay of a corrected sequence. Let them compare two deployments of the same API with different cached keys.

The central insight is that an issuer can return to its old software while tokens it already issued remain in users’ hands. A backup of yesterday’s configuration cannot restore yesterday’s population of tokens. The same problem occurs in ordinary key rotation, so a developer can use the tool before adopting post-quantum signatures.

The main uncertainty is whether the tool will capture real library behavior with little setup. A project that only animates assumptions about caches would have much weaker evidence. The first test should compare predictions against an actual verifier with a cold cache and one with a warm cache. No product or end-to-end migration test has been built as part of this review.

### Three plausible projects

| Candidate | Evidence of need | Existing work | What a solo developer could demonstrate | Assessment |
|---|---|---|---|---|
| Token transport test | Different claim sizes and headers change whether a request fits. | Papers 01–02 and [pqc-jose-token-limits](https://github.com/Arpan0995/pqc-jose-token-limits) already measure this. | Find the first rejected request in one local HTTP chain. | Strong fallback and useful baseline. Limited novelty by itself. |
| Migration ordering planner | Teams need to reason about service dependencies and incomplete evidence. | Papers 04, 06, 10 and 11 already describe planning, ranking and release checks. | Compare proposed orders on small synthetic graphs. | Difficult to prove that a graph score predicts user impact. |
| **Live-token rollback rehearsal** | Services see different key sets and tokens can outlive a release. | Papers 01, 03, 08, 12–15 address different parts. Existing products also check rotation. | Predict and observe a split between two API instances, then replay the same requests under a different order. | **Best initial experiment.** Its value depends on reproducing failures that simpler tests miss. |

These judgments cover feasibility for the demo. Demand and award odds remain unknown.

## Four findings that changed the original idea

### 1. Key rotation already has substantial prior work

The abstract search missed the term JWKS. The full texts of 01, 03, 09 and 14 explicitly discuss published JSON Web Key Sets. In particular, 01 describes retaining verification of earlier tokens during rotation, 03 implements a working post-migration verifier, 09 flags federation rollback as a gap, and 14 performs a second key lookup because keys can rotate. A claim that nobody has tested these pieces would be indefensible.

The external check narrows the opportunity further.

- The [OpenID Foundation](https://openid.net/post-quantum-openid-connect/) describes clients that reject a complete key set when one key type is unfamiliar. Its conformance suites already cover unfamiliar keys in important paths.
- [JWTShield](https://www.jwtshield.com/) advertises checks between key-set snapshots, rotation overlap, returning key IDs and optional sample tokens. [PQAuth](https://docs.pqauth.dev/security/migration-guide/) documents staged deployment, waiting for refresh and token expiry, and rollback. These describe vendor capabilities. I did not independently run their products.
- A [Kubernetes issue report](https://github.com/kubernetes/kubernetes/issues/144924) describes an especially useful case. A verifier with keys already cached can continue working while another instance refreshes and fails on an unfamiliar key. The report concerns particular configurations and versions. It does not establish prevalence or current patch status.

**What remains worth testing** is whether replaying several token cohorts through real verifier instances at different cache ages can uncover a failure that a clean install and a pair of key-set snapshots both miss. I did not find that complete experiment in the 15 supplied papers. This is a testable hypothesis.

### 2. The byte counts agree once we separate the signature from the rest of the token

For a compact signed JWT, count the encoded header and claims, the two dots and the unpadded base64url signature. A signature of *n* bytes consumes ceil(4n/3) encoded characters. The ML-DSA signature lengths come from [RFC 9964](https://www.rfc-editor.org/rfc/rfc9964.html). The following are whole-token sizes in bytes. The last column is the difference after removing the encoded signature.

| Experiment | ML-DSA-44 | ML-DSA-65 | ML-DSA-87 | Other bytes |
|---|---:|---:|---:|---:|
| Encoded signature only | 3,227 | 4,412 | 6,170 | 0 |
| 02, p. 4, Table III | 3,349 | — | 6,292 | 122 |
| [Earlier local probe](migration-rehearsal.md) | 3,422 | 4,607 | 6,365 | 195 |
| 01, p. 6, Table V | 3,474 | 4,659 | 6,417 | 247 |

The 125-byte difference between the two papers for both common algorithms is consistent with the same signature lengths and different signing inputs. Paper 01 also reports 3,551 bytes for its integrated system. That is a separate benchmark. Paper 02 did not report ML-DSA-65 in Table III.

With a hypothetical **4,096-byte token-only budget**, the local ML-DSA-44 example has 674 bytes left. ML-DSA-65 exceeds that budget before adding any claims. Real limits can apply to a cookie, one field, or all request headers. Each rule counts different bytes. The earlier local server measured HTTP admission with explicit header limits. Its 204 responses did not demonstrate successful authentication. Report transport rejection separately from a verifier rejection.

### 3. A single order for entire services hides the decisive step

Paper 04's abstract describes dependent applications being ready first. Its algorithm and conclusion describe providers first. The paper also uses a majority threshold for simulated incompatibility. One critical API can fail even when a majority of services succeeds. Its reported 88.6% reduction is a reduction in modeled failure counts against random ordering.

Break the release into actions. Publishing a new key, learning to parse it, permitting an algorithm, issuing the first new token and removing an old key are different events. A legacy reader may need a parser upgrade **before publication**. A modern reader may need to refresh **after publication but before issuance**. Those requirements can coexist. Missing information should produce an explicit unknown.

### 4. Restoring availability and restoring authorization are separate questions

Paper 05 monitors operational performance. Paper 08 separately asks whether recovery restores privileges that should be unavailable. Paper 12 shows why ordinary request metrics can miss application-level errors. Combine the three. Count legitimate requests rejected and forbidden requests accepted separately. An always-accept implementation could have excellent availability and catastrophic access control. An always-reject implementation could appear to stop every invalid token.

Paper 06 is particularly useful for deciding what to produce. It requires compatibility and rollback evidence at planning time, yet its benchmark supplies modeled evidence. Our narrow contribution could be an export of observed results that a planner or a developer can inspect.

## A proposed experiment to decide whether to proceed

**Example only.** Use synthetic credentials and an isolated local issuer. Two API instances initially trust RSA key R. A planned migration permits R and ML-DSA key M during an explicit overlap. A separate previously revoked test credential stays forbidden. The example uses 15-minute access tokens, zero clock tolerance, no refresh tokens and no key compromise. These are experiment settings. Production policy must determine what remains valid.

| Time | Change | What to observe |
|---|---|---|
| 10:00 | Issue R1. Verify on both instances. | Establish a working baseline and warm one key cache. |
| 10:02 | Publish R and M while continuing to issue RSA. Restart one instance. | Can the cold instance still verify R1? The warm instance alone may give false reassurance. |
| 10:05 | With compatible readers, enable M issuance. | Does each instance refresh when it sees a new key ID? Capture the lookup and actual result. |
| 10:07 | Issue M1, expiring at 10:22. | Verify the same token independently on each route and record the last issuance time. |
| 10:08 | Return issuance to R under the planned rollback policy. Compare two verifier policies. | RSA-only verification strands M1 for up to 14 minutes. Retaining permitted M verification can preserve it. Old and fresh RSA tokens should also work while valid. |
| 10:15 | Replay R1. | R1 must now be rejected even though the RSA key is active again. |
| 10:22 | Replay M1 at expiry and check the revoked credential again. | Neither should be accepted. Check immediately before and at the boundary. |

Run the early publication failure and the later rollback failure separately, then together. Otherwise the first fault can mask the second. If the migration policy requires immediate retirement of M, its rejection is correct. The report should identify the resulting need to sign in again. A compromise response is outside this planned-overlap scenario. Never re-enable a retired or compromised key simply to keep the demo green.

The test should bind each key to an explicitly permitted algorithm, issuer, audience and purpose. Follow [JWT best current practices](https://www.rfc-editor.org/rfc/rfc8725) and [JWT expiration rules](https://www.rfc-editor.org/rfc/rfc7519#section-4.1.4). Accepting two independently signed token formats during a transition does not supply a combined hybrid signature guarantee.

### What would count as useful evidence?

1. Compare three checks on identical fixtures. First run clean before/after tests, then compare the public key sets, then replay the timed release. Record exactly which faults each detects.
2. Start with one maintained verifier and two independent instances. Use a real key endpoint on loopback, synthetic keys and actual signed tokens. Pin library and runtime versions. Add an independent verifier implementation only after the basic experiment works.
3. Cover normal rollover, a cold restart, delayed refresh, early verifier rollback, early key retirement, expiry, revocation and a header rejection. Include a known-good run and a known-bad run. Keep the expected decisions in a separate fixture so the simulator cannot mark its own predictions correct.
4. For every request record scenario, simulated time, verifier version, last refresh, public key IDs, token cohort, expected decision, observed decision and reason. Keep raw tokens, personal data and private keys out of the report. Distinguish observed events, assumptions and untested paths.
5. Re-run a failing sequence after changing only the implicated step. A useful report explains the first unexpected outcome and shows whether the repair introduces a new failure. One example of an unacceptable repair is extending trust so far that a credential remains valid after policy says it must stop.
6. **Decision rule.** Continue if a real verifier shows a repeatable time-dependent failure missed by the simpler checks, the replay explains it, and the corrected run preserves the negative controls. If only a deliberately broken mock fails, limit the claim to a teaching simulation or pursue the smaller transport test. If testing requires rewriting an application, drop the plug-and-play claim until an adapter proves it.

## Evidence from each paper

Page references count from the first PDF page. Each link opens the publisher's record. The review used local copies, which are not part of this repository. Results below are the authors’ reports unless identified as a calculation or a proposal. The review combines a full-text search of all pages with close reading of relevant methods, results and limitations. I did not run the papers’ implementations or reproduce their statistical analyses.

### [01 · Sunera et al.](https://doi.org/10.1109/CCAI69603.2026.11642104) · End-to-end JWT framework

**pp. 3–6, Tables II–V** — The four components handle signing, key publication, validation and revocation. The integrated run covered 200 HTTP requests across 50 iterations. A separate example changes a protected response from 200 to 401 after revocation. This gives us an observable negative control. The RSA and PQ systems differ in multiple components, so a latency difference cannot be assigned to the signature alone. Table II reports 67.64 ms overall versus 67.245 ms elsewhere on p. 5. Avoid treating either as a precise target.

### [02 · Özetci & Demir](https://doi.org/10.1109/UBMK71847.2026.11745105) · Spring Boot token benchmarks

**pp. 3–5, Tables II–IV** — JMH timings and JMeter throughput do not always rank algorithms the same. At 50 virtual users the reported verification throughput for RSA-2048 and ML-DSA-44 is 20,662 and 20,020 requests/s respectively. The client and server shared a host and the encoded payload was fixed at 78 bytes. Repeat tests at different payload sizes and across the actual HTTP hop. Cookie-limit discussion alone is not an observed browser failure.

### [03 · Campbell](https://doi.org/10.3390/computers15090625) · Migration scoring and its own bugs

**pp. 11–14, 20, 28, 36–39** — The study evaluates two coding models across 56 runs in a bounded setting. The strongest evidence for us is the post-review working Go migration. Its six checks include issuance, published-key verification, negative cases and metadata. It exposed four checks that could reject correct work. A final PQ-only verifier correctly rejects RSA in that experiment. A transitional verifier might have to accept an unexpired RSA token. Test policy by phase and verify the test harness itself.

### [04 · Sharma et al.](https://doi.org/10.1109/ICAISET66439.2026.11541993) · Dependency ordering

**pp. 1, 3–6, Algorithm 1 and Tables VI–VII** — Across 90 synthetic runs, mean modeled failures fell from 1,016.1 under random order to 115.7 under the proposed order. The risk-only comparison against optimized ordering has a corrected p-value of 0.075. The majority threshold, cycle handling and inconsistent description of direction limit its use to a comparison strategy. Model publishing, verification and signing as separate changes.

### [05 · Ahmed](https://doi.org/10.1109/INSECT68872.2026.11663812) · Microservice rollback

**pp. 3–6, Tables I–III** — The proposed sidecar tracks errors and resource budgets, then reverts the cryptographic configuration after instability. Tables cover overhead, utilization and scalability. The text discusses recovery, but Table II lists resource utilization and does not show per-token recovery. The reported anomaly improvement cannot establish session continuity. Test a low-volume endpoint separately even if global metrics stay healthy.

### [06 · Das](https://doi.org/10.1109/ICOSICS70095.2026.11746759) · Evidence requirements for a migration plan

**pp. 3–6, Table IV** — The scheduler requires inventory, compatibility, rollback, fallback, observability and approval. For 5,000 synthetic assets, the stricter approach leaves 50.73% modeled exposure versus 48.09% for repaired weighting, while scoring higher on readiness. The benchmark assigns evidence availability. A replay can supply evidence for a specific connection. It cannot approve an organization’s change.

### [07 · Fabrizio et al.](https://doi.org/10.23919/TMA66427.2025.11097002) · University identity federation

**pp. 4–9** — The authors combine 25 days of SURFconext records covering about 106 million requests with operation-level timing to estimate load at a shared hub. This anchors the campus example in a real architecture. They explicitly leave network transport for future work. Use a shared issuer and two applications with different traffic patterns. Avoid claiming that a local fixture recreates their production traffic.

### [08 · Alwash et al.](https://doi.org/10.3390/electronics15184338) · Safety of the recovery path

**pp. 29–32, Table 7** — Across 570 designed cases, both the strongest reactive comparison and PQReach-OT avoided unauthorized authority. The distinction is advance detection of 510 unsafe recovery cases and selection of alternatives in 390 applicable cases. A missing recovery state changed the coverage result. Apply the idea to stale verifier configurations and show which paths were never exercised. Those case counts do not estimate production risk.

### [09 · Dissanayake et al.](https://doi.org/10.1109/ISDFS69419.2026.11459000) · Web authentication review

**pp. 1, 3–5** — The review retained 38 studies from 110 records, covering literature through December 2025. It discusses key-set growth, caching, backward compatibility and missing federation rollback tests. Use it to identify questions. Its timing predates RFC 9964, so check standards and current implementation support separately.

### [10 · Mittal & Gupta](https://doi.org/10.1109/MCNA69896.2026.11574227) · Planning with a digital twin

**pp. 3–6** — The model separates urgency from deployment difficulty, including parser constraints, sizes and maintenance windows. It proposes recalibrating rankings with pilot measurements. Its sensitivity analysis measures ranking stability. A useful pilot result would be the difference between the predicted and measured first failure.

### [11 · Gupta & Mittal](https://doi.org/10.1109/MCNA69896.2026.11574236) · Automation and release decisions

**pp. 3–6** — Worked examples separate evidence extraction from approval. A blocked change can be missing a demonstrated rollback even when the proposed algorithm fits. The paper specifies local deployment and a bounded role for AI, without a production performance evaluation. Keep pass/fail logic deterministic. Explanations can be optional.

### [12 · Dumitraş & Narasimhan](https://doi.org/10.1007/978-3-642-10445-9_18) · Mixed-version failures

**pp. 13–19** — The RUBiS experiments inject upgrade faults and distinguish successful application work from simple HTTP availability. Imago isolates versions to avoid mixed states. A token issued before a change can still reach the new environment even if servers are isolated. Carry test credentials across that boundary and inspect the authorization result.

### [13 · Mondal et al.](https://doi.org/10.26782/jmcms.2026.09.00002) · Simulation and rollback rehearsal

**pp. 18–22** — The smart-grid study explicitly replays rollback before live changes. The authors also show that public device cycle counts imply roughly 32.9 ms for signing alone, undermining a much shorter emulated timing. Some fault checks were constructed around the simulated events. The transferable lesson is to challenge predictions with independent measurements and avoid reporting simulated detection rates as field performance.

### [14 · Schardong et al.](https://doi.org/10.1007/978-3-031-20974-1_20) · OpenID Connect across layers

**pp. 12–18** — Their Python and Docker setup follows a 22-request exchange with two key-set fetches and eight JWT occurrences. The second fetch accounts for possible rotation. It does not demonstrate independent caches converging on different schedules. The experiment also varies network latency. Reuse the request sequence, with current libraries and separate timings for key retrieval, verification and HTTP transport.

### [15 · Sim et al.](https://doi.org/10.1007/978-981-95-8034-7_7) · Staged TLS migration, preprint

**pp. 9–14, 16–19** — Routing policies and hot reload preserve existing connections while changing how new connections are handled. The paper reports 200 repeated handshake measurements per configuration. A bearer token can be reused on a different connection, so these timings cannot establish token continuity. Borrow the staged transition diagram and explicitly test reconnection with an older token.

## Limits and next decision

This is a targeted engineering review of the supplied shortlist. Selection followed the earlier Scopus screening, which is not part of this repository. It cannot establish that no other product exists, certify a deployment, or establish demand. The primary audience to test is a developer who controls both an issuer and a consuming API. Teams using managed sign-in may have no ability to change algorithm or cache settings.

Before a public release, keep licensed paper files private and publish original analysis and DOI links. The shortlist records the source of each copy.

**The decision I would make today** is to spend the first two days of development on the timed comparison. Delay the dashboard, repository scanning, AI patch generation and broad protocol support until there is a reproducible difference worth showing.
