# QuantumShift research · Can valid logins survive a planned rollback?

18 December 2026 · Local compatibility experiment for the Build with Codex project

**Finding.** The updated checklist and ordinary warm and fresh login checks passed a plan that left some newly issued RSA logins temporarily unusable in a separate persistent test consumer. The unchanged Moltworker application accepted the expected logins throughout. There is no claim of a flaw in Moltworker, a library vulnerability, or an outage. All accounts, credentials, key services and traffic were local and synthetic.

## What the project tested

The study compared [the preceding parser-aware checks](../moltworker/README.md) with replaying different key retrieval histories. See the [plan recorded before testing](plan.md) and the later [in-flight response experiment](in-flight-plan.md). These are our experimental baselines. The tested rollback resumes RSA issuance using a **new, approved backup key**. Reusing a key already present in every verifier is a different case.

- A was the previous RSA key. B was the ML-DSA-44 signing key. C was the new RSA signing key published at time zero. Legitimate A and B sessions remained valid until expiry. No compromise or forced revocation was modeled.
- Moltworker [constructs a resolver in its verification function](https://github.com/cloudflare/moltworker/blob/7b00c1d7292190f2327e93bdcc7a0eabb0a26123/src/auth/jwt.ts). The separate local login handler retained a jose resolver across requests. Both received the same synthetic public key service, with a simulated 60-second intermediary cache implemented on a loopback server. The persistent resolver was configured with a 60-second key lifetime and a 30-second interval before retrying on an unknown key.
- The 900-second lifetimes, zero leeway and signing times were fixture rules. The signed inputs, HTTP parser, JOSE decisions, key lookups and response statuses were executed. A controlled clock covered the timing matrix. Independent elapsed-time runs used no clock overrides.
- Both pinned upstream suites passed 83/83 under UTC. The earlier 54 single-header 8,000-byte cases passed the parser-aware calculation. The largest new measured URL plus field names and values was 3,549 bytes. Every login request reached its handler. No 431 contributed to this result. Expected wrong audience, wrong issuer and expiration denials were checked separately.

## Observed results

| Test | Valid new RSA logins denied | Interpretation |
|---|---:|---|
| Rollback at 75 s, app and fresh and long-running controls | 0 of 3 | The original gate plus separate timing checks for each layer passed |
| Same rollback, varying first key lookup each second from 0 to 74 | 13 of 75 | Only first lookups at 46–58 s failed |
| Same histories, intermediary caching disabled | 0 of 75 | The second cache mattered |
| Same histories, rollback at 90 s with no added network delay | 0 of 75 | Extra time covered the observed window |

Three independent key sets per version gave identical rows with jose 6.1.3 and 6.3.1. Each history is a deliberately chosen test case. The counts cannot estimate affected users. Existing RSA and ML-DSA sessions continued to work, including on the affected clients. The 13 denials were HTTP 401 with `ERR_JWKS_NO_MATCHING_KEY` and no key fetch. Unchanged tokens recovered on the first one-second retry at or after the cooldown ended, 1–13 seconds after rollback.

**Why it happened.** The intermediary filled at −1 s, so requests before 59 s could still receive A+B. A consumer receiving this response at 50 s began a fresh 30-second cooldown locally. At 75 s it knew only A+B and could not yet refresh on seeing C. A fresh client saw A+B+C. The [jose source](https://github.com/panva/jose/blob/v6.3.1/src/jwks/remote.ts#L456-L516) records a successful load time and checks the cooldown before retrying. [Measured timing trace](wall-clock.json) shows the same signed token succeeded on the later retry at 81.5 s.

### When the stronger rule also missed

A 90-second wait combines intermediary lifetime and the shorter of the local lifetime and cooldown for this new-key case. We tested the assumption of immediate delivery in a separate, targeted [real-time run](in-flight.json). Two clients requested the same key set at about 58 s. One received it immediately. The other completed at 61.041 s after a three-second delay introduced by the fixture. At 90 s the immediate and fresh clients accepted C. The delayed client declined C without a lookup and accepted the same token on retry at 94 s. This comparison was performed once on the project's jose 6.3.1, outside the upstream application.

**Limit of the claim.** The conservative 120-second sum of the two cache lifetimes would have blocked both proposed schedules before replay. Its sufficiency was not tested. The experiment demonstrates a miss against our previous gate and a failure of the 90-second estimate under delay. It does not show that all careful static policies fail.

## Elapsed-time reconfirmation · 19 December 2026

The [unchanged repeat](repeated-in-flight.json) matched the original eight decisions and lookup counts. Two additional runs recorded the resolver's actual cache update timestamp. See [trial one](observed-in-flight.json), [trial two](observed-repeat.json) and the [protocol](reconfirmation-plan.md). In both, the 90 s attempt on the delayed resolver failed without a lookup. Earlier sessions still passed. A separate delayed resolver that first saw C at 93 s succeeded, as did the original delayed resolver on retry at 94 s. These observations apply to this fixture.

Run `npm run reconfirm` from the project root to collect fresh elapsed observations and compare with the controlled checks. Use `npm run reconfirm -- --recorded` to check the first saved instrumented trace against a new controlled replay. Neither command requires an upstream checkout. See [Milestone 05](../../challenge/MILESTONE-05.md) for interpretation and clock precision.

## Decision for the project

A useful migration check should include a consumer that obtained the outgoing keys shortly before the intermediary refreshed. Verify the approved backup signing key through each supported consumer path before changing issuance, including a delayed response and a newly started process. Continue testing unexpired sessions and invalid controls independently. If propagation bounds or consumer coverage are missing, leave readiness unresolved. No fixed delay is universally safe. The single change that removed all 13 denials was tested only inside the fixture. No production cache settings changed.

## Evidence and reproducibility

Codex wrote the research fixtures, ran the pinned tests and local comparisons, and checked consistency. No platform build, application edits, staging or deployment was performed. The experiments printed no signed tokens or private keys. Use Node 24.13.0 with the existing project lockfile. The [previous setup](../moltworker/README.md) describes the disposable app checkouts. From the project root, with those checkouts in the indicated temporary directory, run each command in PowerShell.

```powershell
$lab = Join-Path $env:TEMP 'qs-7b00c1d7'
foreach ($v in 'app','candidate') {
  node research/rollback/sessions.mjs "$lab\$v" | Set-Content -Encoding ascii "$lab\$v-sessions.json"
  if ($LASTEXITCODE) { throw 'Session test failed' }
}
node research/rollback/verify.mjs "$lab\app-sessions.json" "$lab\candidate-sessions.json" |
  Set-Content -Encoding ascii "$lab\observed.csv"
if ($LASTEXITCODE) { throw 'Evidence changed' }
Compare-Object (Get-Content research/rollback/evidence.csv) (Get-Content "$lab\observed.csv")
node research/rollback/wall-clock.mjs
node research/rollback/wall-clock.mjs --in-flight
```

[Evidence CSV](evidence.csv) contains 225 unique history rows after checking agreement across all six runs. Times in the CSV are seconds relative to publication. Age is the age of the intermediary entry when first read. The elapsed-time scripts print new traces to the console. Exact elapsed milliseconds vary. The original 75-second trace predates the addition of completion timestamps for the follow-up.
