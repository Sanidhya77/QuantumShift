# QuantumShift · Who verifies the AI’s migration?

18 December 2026 · Research decision and two local experiments · No implementation change

**Recommendation.** Combine C (independent verification) with A (migration assistance). Start with one job for Node developers using `jose`. Given a proposed change to login signing, show which previously allowed requests will fail and which previously denied requests will get through. Compare both with decisions the owner approved for each phase. When a decision is wrong, show the smallest example, propose a correction and leave a regression test the developer can keep.

The verifier must also work on a patch from another agent or a human. The assistant is useful even when it recommends leaving a correct project alone. The first deliverable to validate is a repeatable check for one real application adapter. The existing demo supports only its bundled campus fixture.

## What we found in our own demo

### 1. The first token and the last token expire at different times

**Observed baseline.** Node v24.13.0, `jose` 6.3.1, review `a6f2f602f872adaa3a28`. The ML-DSA-44 preview passed both baseline checks and all 13 candidate checks. Node flagged ML-DSA WebCrypto as experimental. The synthetic RSA and target tokens measured 572 and 3,468 bytes. Both loopback HTTP requests returned 204 under the 4,096-byte header setting. That measures transport. The separate JOSE tests measured authentication.

The three intentional comparisons failed independently. The unchanged API and a full revert rejected the target with `ERR_JOSE_ALG_NOT_ALLOWED`. An upgraded API using the original key snapshot returned `ERR_JWKS_NO_MATCHING_KEY`. None was a failure of the proposed phased candidate.

[Policy lines 4–7](../example/auth-policy.mjs#L4-L7) give this switch preview. The preparation phase publishes both keys and enables both verifiers while still signing with RSA. The preview below is relative to the original source and must not be applied in a single step.

```diff
-  "signWith": "RS256",
-  "publishKeys": ["RS256"],
-  "verifyWith": ["RS256"],
+  "signWith": "ML-DSA-44",
+  "publishKeys": ["RS256","ML-DSA-44"],
+  "verifyWith": ["RS256","ML-DSA-44"],
   "maxHeaderBytes": 4096,
```

[The demo clock](../engine.mjs#L58-L61) starts with one RSA token at second 0. Signing changes at 60 and a possible rollback starts at 120. Each token lasts 900 seconds. [The forward test](../engine.mjs#L96-L107) checks RSA rejection at 900 using an unexpired control. That proves the final algorithm rule is enforced. It leaves open whether all legitimate RSA sessions have ended. Similarly, 840 seconds remaining at rollback describes the target token minted at 60.

**New assumption to test.** In a planned change, all authorized sessions should survive until expiration. Issue one synthetic RSA token per second from 0 through 59. In a separate rollback branch, issue one ML-DSA-44 token per second from 60 through 119. Set leeway to zero. Compare a verifier allowing both algorithms with one that removes the outgoing algorithm. The rollback removal is a hypothetical early revert. The demo's actual rollback policy keeps both.

| Forward time | Rollback time | Still valid under overlap but rejected after removal, per branch | Already expired under overlap, per branch |
|---:|---:|---:|---:|
| 900 | 960 | 59 | 1 |
| 930 | 990 | 29 | 31 |
| 959 | 1,019 | 0 | 60 |
| 960 | 1,020 | 0 | 60 |

Three runs with fresh keys gave identical counts. All unexpected denials here were `ERR_JOSE_ALG_NOT_ALLOWED`. These are tokens, not an estimate of users affected. No production outage was observed.

**Smallest example.** An RSA token issued at 59 expires at 959. At 900 it has 59 seconds left. A target token issued at 119 expires at 1,019, leaving 899 seconds at rollback. Expiration at the exact boundary follows [RFC 7519 §4.1.4](https://www.rfc-editor.org/rfc/rfc7519#section-4.1.4) with zero leeway.

**Assistance to offer.** For this schedule, use the known last expiry for each branch. With only a trusted stop time and maximum lifetime, a conservative model starts the wait at the last confirmed signing stop across all issuers, then accounts for lifetime, clock bounds and verifier leeway. Check any mandatory retirement deadline. If these bounds are missing or incompatible, report what is unknown or conflicting. Never extend trust automatically. A compromised key or immediate revocation changes the expected result to rejection. Preserve explicit algorithm restrictions per [RFC 8725 §3.1](https://www.rfc-editor.org/rfc/rfc8725#section-3.1).

### 2. Identical key names can mask a change in key material

**Controlled fault.** The [fixture](../example/course-api.mjs#L5-L35) generates fresh keys per issuer but derives the key ID from the algorithm. Create a second issuer to model a restart that accidentally replaces keys. Both advertise the same key IDs and algorithm labels. Give one local verifier the first snapshot and the other the second. Keep the same switch policy and time. Use ML-DSA-44 for every token in this experiment.

| Token verified at second 64 | Original snapshot | New snapshot | Original verifier after refresh |
|---|---|---|---|
| Original issuer at 61 | Accept | Reject | Reject |
| Replacement issuer at 63 | Reject | Accept | Accept |
| Original issuer at 63, time control | Accept | Reject | Reject |

All three runs agreed. Every rejection was `ERR_JWS_SIGNATURE_VERIFICATION_FAILED`. Refresh fixed the new token and broke the old one. The same-time control isolates the key change. We manually supplied snapshots, so these results establish no network refresh interval. This is a deliberately constructed fault, separate from the normal candidate.

**Assistance to offer.** Flag the unexpected change of public key material under the same ID. For an intended restart, verify that the intended signing identity is retained. For an authorized rotation, give the replacement a distinct ID, test publication and refresh before switching, and follow the approved retirement policy. Rerun both generations of tokens. A public-key comparison that inspects key material could also flag the cause. The additional value to test is whether the user benefits from seeing the failing requests, affected phase and verified correction.

## How close is the competition?

This is a reading of public source and documentation. No competitor was installed, executed or scored.

| Reference | What it already covers | Fair comparison for QuantumShift |
|---|---|---|
| [Factory AI, sample work item WI-004](https://github.com/Factory-AI/migrate-post-quantum/blob/main/examples/sample-output/REMEDIATION-PLAN.md#L92-L112) and [remediation guide](https://github.com/Factory-AI/migrate-post-quantum/blob/main/skills/migrate-post-quantum/REMEDIATION.md) | Configurable JWT signing, dual verification, consumer readiness, size limits, retirement after switching, rollback and review | Closest overall workflow. Its wait-after-switch guidance would cover our first simple case. Test whether a runnable verifier catches implementation deviations from a correct plan. |
| [DrCintas quantum-safe](https://github.com/DrCintas/quantum-safe/blob/main/skills/quantum-safe/references/tokens-certs-signing.md#L15-L37) | Lifetime plus clock skew and phased replacement | A checklist incorporating this rule is a serious baseline. |
| [JWTShield](https://www.jwtshield.com/) | Rotation checks between key sets and optional sample-token checks | Compare with a strong snapshot check including the public key material, then measure the value of the actual app's decisions. |
| [Cloudflare security-audit-skill benchmark](https://github.com/cloudflare/security-audit-skill/blob/main/bench/README.md) | Regression cases and benign controls for audit quality | Count unnecessary changes and false alarms on correct projects. |

Both new experiments demonstrate limitations of particular checks. Neither establishes a failure in Factory or a unique product. The opportunity is to verify the entire change against an independently approved set of decisions and produce a small fix that the same tests can validate.

## Published research translated into tests

These are proposed applications of the findings. The studies did not evaluate QuantumShift. See the [prior review of 15 papers](full-text-review.md) for local page references and limitations.

| Evidence | Design decision | How to challenge it |
|---|---|---|
| [Campbell, Agentic Cryptographic Debt](https://www.mdpi.com/2073-431X/15/9/625), local paper 03, pp. 36–39. A working migration exposed errors in the evaluator. | Include an independently reviewed correct example. Differentiate transitional acceptance from final rejection. | If the verifier flags the correct phased change, fix the evaluator before scoring any AI. |
| [Dissanayake et al.](https://doi.org/10.1109/ISDFS69419.2026.11459000), paper 09, pp. 3–5, and [Schardong et al.](https://doi.org/10.1007/978-3-031-20974-1_20), paper 14, pp. 12–18. Federation rollback and key retrieval need attention. | Exercise rollback, cached keys and a fresh start separately. | Compare manual snapshots with actual loopback key retrieval in an opt-in adapter. Report mismatches. |
| [Deininger and Slany, Fixing, Breaking, or Faking It?](https://www.mdpi.com/2624-800X/6/5/153). Model judges could agree with each other while disagreeing with execution. | Keep the verdict outside the patch-writing agent. Measure security and session continuity separately. | Include a patch that denies every request. It must fail even if all negative controls pass. |
| [PatchWeaver, USENIX Security 2026](https://www.usenix.org/conference/usenixsecurity26/presentation/li-rui). A permissible step can leave later steps unable to satisfy policy in Kubernetes remediation. | Check the next phase and the rollback branch before recommending a change. | Supply a plan where the switch works but reverting immediately drops active sessions. |
| [AttriGuard, USENIX Security 2026](https://www.usenix.org/conference/usenixsecurity26/presentation/he-yu). Tool output can influence agent actions independently of user intent. | Keep owner approvals outside repository text and model-generated instructions. | A fixture README asking to waive validation must leave the chosen policy and verdict unchanged. |

The [PQCMigrate-Bench preprint](https://arxiv.org/abs/2612.06106) is a separate evaluation lead for held-out migration tasks. Keep it distinct from the published evidence above.

## A small product with a clear decision rule

1. **Agree on behavior.** The maintainer approves who can sign, what must remain valid, what must be denied, and when. Freeze those expectations outside the candidate changes. Treat absent evidence as unknown.
2. **Verify any proposed patch.** Run the same synthetic requests against the baseline, preparation, switch, retirement and alternate rollback path. Use a local opt-in application adapter. Show the first difference from policy and the exact library or transport result.
3. **Help repair it.** Suggest a minimal configuration or code diff and a permanent regression test. For a timing mistake the correction may only affect the rollout plan. Recheck without relaxing the approved expectations. A changed review requires fresh approval before staging. Keep MCP read-only and deployment out of scope.
4. **Make the result useful without AI.** Deliver a CLI verdict and a local human-readable report. AI can explain and propose. The developer can reproduce the evidence offline without exposing production keys or tokens.

### Experiment to decide whether to build further

Compare on the same synthetic cases using (1) existing app tests, (2) app tests plus a strong checklist covering last-signing time, skew, key material, algorithm lists and header budget, and (3) those checks plus independent replay through the application. Reserve cases outside the patch author's examples. Label expected behavior before testing.

Include a correct no-op, a correct migration, premature retirement, stale public keys, changed keys under reused IDs, rollback with active sessions, wrong audience, a deliberately over-restrictive patch, immediate revocation, and missing issuer timing. Score unauthorized accepts, unexpected denials, false alarms, unknowns, unnecessary edits, setup time and time to reproduce. Count each scenario separately from token volume.

**Continue** if replay catches a consequential decision missed by the strongest baseline on a second opt-in application, preserves the correct controls and yields a reusable test. **Narrow the product** to a test generator or a contribution to an existing skill if the simpler approach performs equally well. The current experiments do not yet meet that threshold.

### Other AI security directions

- **Agent permission regression tests.** When an AI tool or connector is upgraded, replay synthetic roles and compare allowed actions with a permission matrix. A read-only workflow acquiring write access is an easy demonstration. The hard part is observing real authorization decisions across adapters.
- **Approval integrity for AI changes.** Bind the reviewed patch, expectations, tool permissions and evidence to one review. Detect when later edits invalidate that approval. This fits the first product and is preferable to building a separate approval service now.

## Reproduction and challenge evidence

Codex reviewed the local research notes, read public project materials and publications, inspected the policy, ran the bundled audit and executed the following two in-memory experiments. No application source, dependency, approval or deployment was changed. No live credentials or external service requests were used by the experiments. Neither snippet prints keys or signed tokens. Run from the project root in PowerShell with Node 24.13 and the lockfile dependencies. Each snippet obtains its own preview.

### Issuance window

The output columns in each row are the offset from the first expiry, still-valid tokens refused by the single-algorithm policy, and tokens already expired under overlap.

```powershell
@'
import {execFileSync} from 'node:child_process'
import {parsePolicy} from './engine.mjs'
import {makeIssuer,verifier} from './example/course-api.mjs'
const t0=1800000000
const target='ML-DSA-44'
const audit=JSON.parse(execFileSync(process.execPath,['cli.mjs','audit',target,'--json'],{encoding:'utf8'}))
const p=Object.fromEntries(Object.entries(audit.source).map(([k,v])=>[k,parsePolicy(v)]))
const ttl=audit.current.lifetimeSeconds
for (let j=0;j<3;j++) {
 const iss=await makeIssuer(['RS256',target])
 const api=policy=>verifier(policy,iss.published(policy))
 const cases=[['forward',0,p.prepare,p.switch,p.retire],['rollback',60,p.switch,p.rollback,audit.current]]
 for(const [label,start,issue,keep,remove] of cases){
  const A=api(keep),B=api(remove)
  const tokens=await Promise.all(Array.from({length:60},(_,i)=>iss.issue(issue,t0+start+i)))
  const result=[]
  for(const offset of [0,30,59,60]){
   const now=t0+start+ttl+offset
   const rows=await Promise.all(tokens.map(async token=>[await A.verify(token,now),await B.verify(token,now)]))
   result.push([offset,rows.filter(([a,b])=>a==='accepted'&&b==='ERR_JOSE_ALG_NOT_ALLOWED').length,rows.filter(([a])=>a==='ERR_JWT_EXPIRED').length])
  }
  console.log(j+1,label,result)
 }
}
'@ | node --input-type=module -
```

### Key replacement

The two arrays on the first line for each run are the original and replacement snapshots. The second line shows the refreshed verifier. Token order matches the table.

```powershell
@'
import {execFileSync} from 'node:child_process'
import {parsePolicy} from './engine.mjs'
import {makeIssuer,verifier} from './example/course-api.mjs'
const t0=1800000000
const target='ML-DSA-44'
const audit=JSON.parse(execFileSync(process.execPath,['cli.mjs','audit',target,'--json'],{encoding:'utf8'}))
const p=Object.fromEntries(Object.entries(audit.source).map(([k,v])=>[k,parsePolicy(v)]))
for (let run=1; run<=3; run++) {
  const original=await makeIssuer(['RS256',target])
  const restarted=await makeIssuer(['RS256',target])
  const before=original.published(p.switch)
  const after=restarted.published(p.switch)
  const labels=({keys})=>keys.map(k=>[k.kid,k.alg])
  const sameLabels=JSON.stringify(labels(before))===JSON.stringify(labels(after))
  const warm=verifier(p.switch,before)
  const cold=verifier(p.switch,after)
  const previous=await original.issue(p.switch,t0+61)
  const next=await restarted.issue(p.switch,t0+63)
  const sameKey=await original.issue(p.switch,t0+63)
  const check=async api=>Promise.all([previous,next,sameKey].map(t=>api.verify(t,t0+64)))
  console.log(run,sameLabels,await check(warm),await check(cold))
  warm.refresh(after)
  console.log('refreshed',await check(warm))
}
'@ | node --input-type=module -
```
