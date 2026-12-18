# Second application experiment · Moltworker

18 December 2026 | Decision for QuantumShift C + A

**Result.** One request passed both of our checklist variants and failed in a local HTTP/1.1 gateway before the app could authenticate it. The same signed request worked on a shorter URL. This was an exploratory follow-up to the initial matrix. The comprehensive checklist already blocked the overall migration on other cases. The new contribution is an additional failing journey and a way to test a correction. The data do not establish that replay is necessary when the parser's exact counting rule is already known.

## What changed and what stayed fixed

We tested [Cloudflare Moltworker at 7b00c1d7](https://github.com/cloudflare/moltworker/tree/7b00c1d7292190f2327e93bdcc7a0eabb0a26123) on Node 24.13.0 using its locked jose 6.1.3 and a separate test checkout pinned to jose 6.3.1. Only jose changed versions in the second dependency tree. Both versions already verified ML-DSA-44 with this Node runtime. The first control expected a rejection on the older version and received success, so we expanded that control to the complete matrix. The issuer's switch from RS256 to ML-DSA-44 drove the difference. The library bump was unnecessary for this test. Node flagged the ML-DSA WebCrypto API as experimental.

[Existing JWT tests](https://github.com/cloudflare/moltworker/blob/7b00c1d7292190f2327e93bdcc7a0eabb0a26123/src/auth/jwt.test.ts) mock jose. [Middleware tests](https://github.com/cloudflare/moltworker/blob/7b00c1d7292190f2327e93bdcc7a0eabb0a26123/src/auth/middleware.test.ts) cover the choice between a header and a cookie. We did not modify upstream source or tests. With UTC, the entire upstream suite passed 83/83 on both versions. With the local India time zone, both versions passed 82/83. The same [hourly cron expectation](https://github.com/cloudflare/moltworker/blob/7b00c1d7292190f2327e93bdcc7a0eabb0a26123/src/cron/wake.test.ts#L126-L140) failed on both. All 30 auth tests passed in both time zones.

**Real components.** A disposable Node HTTP server on 127.0.0.1, real signatures, Hono, the upstream [middleware](https://github.com/cloudflare/moltworker/blob/7b00c1d7292190f2327e93bdcc7a0eabb0a26123/src/auth/middleware.ts), [verifier](https://github.com/cloudflare/moltworker/blob/7b00c1d7292190f2327e93bdcc7a0eabb0a26123/src/auth/jwt.ts) and, in the final confirmation, [admin route](https://github.com/cloudflare/moltworker/blob/7b00c1d7292190f2327e93bdcc7a0eabb0a26123/src/routes/admin-ui.ts). The fixture checks email and name after authentication. HTTP 204 means that the fixture handler or stub asset binding completed the request.

**Modeled components.** A hypothetical Node ingress with an 8,000-byte setting, an in-memory public key response, synthetic issuer, time, browser-like headers, query parameters and an asset stub. The root uses a test handler. No Cloudflare account, Worker sandbox, browser, upstream production deployment or AWS service was tested. The limit was motivated by a [published private API quota](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-execution-service-limits-table.html). The accounting below is specific to Node. [Cloudflare describes the assertion header and optional cookie](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/). Whether a given deployment forwards both must be measured. The 4,096-byte cookie budget is a fixture rule. Every cookie in this matrix fit.

## Comparison

The [initial plan](plan.md) was recorded before the test runs. The [URL follow-up](follow-up.md) was defined after the first results. The assumptions belong to this experiment, not to an external vendor's checklist.

| Check | Observations |
|---|---|
| Upstream tests | No change in the test outcome. They do not exercise this gateway. |
| Sample checklist | The short name on all paths and longest names with single credentials fit. The lifecycle checks passed. |
| Full header and cookie calculation | At the root it predicted both failures, with 48 and 64 three-byte characters and the token sent twice. Across three URLs it predicted six failing combinations. It already gives a release-level block. |
| Replay | Seven out of 81 distinct ML-DSA-44 combinations at 8,000 bytes received 431. All 81 equivalent RSA requests passed. The extra case was a 32-character multilingual display name on a long URL. |
| Parser-aware calculation added afterwards | Predicted every outcome in the 324-case transport matrix, including the 16 KiB diagnostic comparison. This is a useful new baseline for the next study. |

Each matrix combines nine names, two algorithms, three delivery modes, three URLs and two limits. Each run adds 12 separate phase checks. All 336 observations matched across three fresh sets of keys per version on two versions. They are repeated measurements, not independent real-world traffic samples. The synthetic name sizes deliberately vary UTF-8 byte length. The result concerns encoded size, independent of language.

### Smallest demonstrated discrepancy in the matrix

The 3,752-byte signed ML-DSA-44 token was carried in both the assertion header and cookie. The cookie name and value occupied 3,769 bytes. The full serialized header lines occupied 7,961 bytes including separators, comfortably within the cookie rule and just under the header budget.

| Request with the same 32-character profile | Serialized header lines | URL bytes | HTTP | Key lookups | Asset reads |
|---|---:|---:|---:|---:|---:|
| RSA, both, long admin URL | 2,181 | 113 | 204 | 1 | 1 |
| ML-DSA-44, both, short admin URL | 7,961 | 8 | 204 | 1 | 1 |
| ML-DSA-44, both, long admin URL | 7,961 | 113 | **431** | 0 | 0 |
| ML-DSA-44, header only, long admin URL | 4,182 | 113 | 204 | 1 | 1 |
| ML-DSA-44, both, long admin URL, diagnostic 16 KiB listener | 7,961 | 113 | 204 | 1 | 1 |

Node's [URL and header callbacks](https://github.com/nodejs/node/blob/v24.13.0/src/node_http_parser.cc#L285-L337) feed [one counter](https://github.com/nodejs/node/blob/v24.13.0/src/node_http_parser.cc#L917-L926). In these inputs the names and values contribute 7,917 bytes. The short URL yields 7,925. The deep link yields 8,030 and reaches the limit before middleware. This explains the observed denial without attributing it to failed signature validation.

### Migration assistance worth testing

For an integration that controls the upstream forwarding step, evaluate forwarding the trusted assertion once and omitting the redundant authorization cookie on that internal hop. Preserve cookie handling where the login flow requires it, keep issuer, audience and signature checks, and validate that the assertion is from a trusted source. Changing the downstream middleware cannot repair a request already rejected upstream. The single-header control passed all 27 target combinations at 8,000 bytes. This tested a request shape, not an installed proxy change. No production setting was modified.

All phase checks were distinct from the size experiments. RSA before and during overlap, restored issuance, active target tokens after rollback and target-only verification after RSA expiry worked. Expired tokens and wrong audience were denied for the expected JOSE errors. The signer chose distinct key IDs and algorithms and the fixture checked public thumbprints. The app uses the issuer and audience plus the supplied key set. This is not an audit of all possible algorithms. The clock assumed a 900-second lifetime and zero leeway. Fetches were served from memory. No cache propagation or network latency was measured.

**Decision.** Continue with a narrow verification experiment that uses actual deployment request shapes and compares proposed corrections. Treat parser-aware accounting as a baseline. Before claiming broader superiority, test on an independently specified ingress and journey where the stronger baseline passes the entire release. The results support a reproducible transport check. They do not establish a security vulnerability, production impact, uniqueness, or a general-purpose migration platform.

## Evidence and rerun

[Aggregated observations](evidence.csv) contain one row per unique check after verifying all six runs agree. The sampled flag marks checklist membership. The staticPass field covers only header and cookie sizing. The hit column counts application entry. The expected column gives the policy outcome. HTTP 401 in an expiry or wrong-audience control is expected. [Replay fixture](replay.mjs) and [comparison assertions](compare.mjs) use no stored credentials. The latter deliberately fails if results change.

Codex performed the source review, prepared the isolated checkouts, ran upstream tests, wrote and executed these research fixtures, and compared the evidence. The only changes in the project are research artifacts. The existing campus demo was checked separately. Its five tests passed. ML-DSA-44 passed its preview and ML-DSA-65 produced the expected 431 block.

To reproduce from the project root with Node 24.13.0, npm 11.6.2 and the project's lockfile dependencies installed, run the following in a fresh PowerShell session. The checkouts are disposable. The final fixture uses both application versions with real middleware and the admin route. The raw JSON contains only diagnostic measurements.

```powershell
$lab = Join-Path $env:TEMP ("qs-molt-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $lab | Out-Null
$sha = '7b00c1d7292190f2327e93bdcc7a0eabb0a26123'
foreach ($v in 'app','candidate') {
  $dest = Join-Path $lab $v
  git -c core.autocrlf=false clone --quiet --no-checkout https://github.com/cloudflare/moltworker.git $dest
  if ($LASTEXITCODE) { throw 'Clone failed' }
  git -C $dest -c core.autocrlf=false checkout --quiet --detach $sha
  if ($LASTEXITCODE) { throw 'Checkout failed' }
  Push-Location $dest
  try {
    if ($v -eq 'app') {
      npm.cmd ci --ignore-scripts --no-audit --no-fund
    } else {
      npm.cmd install --ignore-scripts --no-audit --no-fund --save-exact jose@6.3.1
    }
    if ($LASTEXITCODE) { throw 'Install failed' }
    $env:TZ = 'Asia/Kolkata'
    npm.cmd test
    # Compare the cron result above with UTC.
    $env:TZ = 'UTC'
    npm.cmd test
    if ($LASTEXITCODE) { throw 'UTC suite changed' }
  } finally { Pop-Location }
  node research/moltworker/replay.mjs $dest | Set-Content -Encoding ascii "$lab\$v.json"
  if ($LASTEXITCODE) { throw 'Replay failed' }
}
node research/moltworker/compare.mjs "$lab\app.json" "$lab\candidate.json" |
  Set-Content -Encoding ascii "$lab\observed.csv"
if ($LASTEXITCODE) { throw 'Evidence changed' }
Compare-Object (Get-Content research/moltworker/evidence.csv) (Get-Content "$lab\observed.csv")
```
