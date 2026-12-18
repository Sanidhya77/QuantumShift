# Can we change login signatures without locking anyone out?

Research note · 17 December 2026 · Concept evaluation for [Build with Codex](https://www.geeksforgeeks.org/build-with-codex-access-code)

**Decision to test** — Build a local rehearsal tool for a planned move from RSA-signed JSON Web Tokens (RS256) to ML-DSA. Start with a Node.js API behind an HTTP gateway. A developer needs to know which component must change first, which valid requests would fail mid-release, and when a rollback would strand existing sessions.

The first target user is a maintainer who controls the token issuer and one or two APIs. The first demo can be a university portal with a course API and a library API. No production users, private keys, accounts or campus infrastructure are needed.

## Why this problem

[OpenID Foundation](https://openid.net/post-quantum-openid-connect/) reports that some clients reject an entire published set of public keys when they see an unfamiliar key type. Publishing a new key can therefore interrupt verification of old tokens **before the first new token is issued**. OpenID also describes testing for unknown keys and a staged migration by client. [Microsoft's guidance on signing key rollover](https://learn.microsoft.com/en-us/azure/active-directory/develop/signing-key-rollover) explains how caching and refresh affect when a verifier sees a new key.

There is a second, independent failure. Signature verification can succeed locally while an HTTP server rejects the request before application code sees it. See the experiment below. In both cases a test of only the final upgraded application can miss a broken rollout.

## What already exists

| Prior work | What it covers | What to investigate beyond it |
| --- | --- | --- |
| [pqshift](https://pqshift.dev/) | Hybrid TLS changes and handshake tests in CI | Timed changes to login signatures |
| [Kosa8](https://docs.kosa8.com/guides/post-quantum-migration/) | Sandboxed migrations, lists JWT signing as requiring human design | Executable evidence to support that design |
| [OpenID Foundation](https://openid.net/post-quantum-openid-connect/) | Conformance checks for unfamiliar keys, staged rollout guidance | Replay a specific deployment sequence with cached keys and live sessions |
| [pqc-jose-token-limits](https://github.com/Arpan0995/pqc-jose-token-limits) | Empirical JWT size tests across servers and transports | Combine transport checks with verifier compatibility and rollback timing |

This is a targeted review of public documentation, published abstracts, preprints and repositories. Commercial features are vendor descriptions. We have not independently tested these products. No worldwide novelty or legal priority claim follows from this search.

**Novelty hypothesis** — For a small deployment, show the first failing request, the reason and a reproducible alternative sequence, including rollback, all offline. Search specifically for tools already doing all three before committing to the feature set.

## First experiment

Node.js 24.13.0 with OpenSSL 3.5.4 on Windows. One synthetic payload, fresh in-memory keys, compact signed tokens and two explicitly configured HTTP/1.1 request header budgets on loopback. Both budgets are test settings. Other headers and the Bearer prefix also consume the budget.

| Algorithm | Token bytes | 4,096-byte budget | 8,192-byte budget |
| --- | ---: | ---: | ---: |
| RS256, 2,048-bit RSA | 531 | 204 | 204 |
| ML-DSA-44 | 3,422 | 204 | 204 |
| ML-DSA-65 | 4,607 | 431 | 204 |
| ML-DSA-87 | 6,365 | 431 | 204 |

Every signature verified locally. Changing the signed message invalidated each signature. HTTP 204 means the test handler received the request. HTTP 431 means the server rejected the headers. The handler performs no authentication. This measures transport and signatures separately. It does not exercise token expiry, browser cookies, identity providers, real proxies or a complete login. A larger header setting in this experiment is not a production recommendation.

### Reproduce

Save the block as `probe.cjs` in a temporary folder and run `node probe.cjs` with the runtime above. No packages or outbound requests are needed. Each row prints the budget, algorithm, token bytes, signature check, altered-message check and HTTP status.

```js
const http = require('node:http');
const {generateKeyPairSync, sign, verify} = require('node:crypto');
const enc = x => Buffer.from(JSON.stringify(x)).toString('base64url');
const payload = enc({iss:'https://id.example',aud:'demo',sub:'synthetic-user',
                     iat:1800000000,exp:1800000900});
async function run(maxHeaderSize) {
  const server = http.createServer({maxHeaderSize}, (req,res) => {
    res.writeHead(204).end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    for (const alg of ['RS256','ML-DSA-44','ML-DSA-65','ML-DSA-87']) {
      const rsa = alg === 'RS256';
      const {privateKey,publicKey} = rsa
        ? generateKeyPairSync('rsa',{modulusLength:2048})
        : generateKeyPairSync(alg.toLowerCase());
      const hash = rsa ? 'sha256' : null;
      const msg = Buffer.from(enc({alg,typ:'JWT',kid:'demo-1'})+'.'+payload);
      const sig = sign(hash,msg,privateKey);
      const token = msg.toString()+'.'+sig.toString('base64url');
      const ok = verify(hash,msg,publicKey,sig);
      const altered = verify(hash,Buffer.from(msg+'x'),publicKey,sig);
      const status = await new Promise((resolve,reject) => {
        http.get({host:'127.0.0.1',port:server.address().port,agent:false,
          headers:{Authorization:'Bearer '+token}},res => {
          res.resume();
          resolve(res.statusCode);
        }).on('error',reject);
      });
      console.log(maxHeaderSize,alg,token.length,ok,altered,status);
    }
  } finally { server.close(); }
}
run(4096).then(()=>run(8192)).catch(e=>{console.error(e); process.exitCode=1});
```

## Product experiment for one month

1. **Zero setup demo.** A local command launches a fixture with one issuer, two API verifiers and an HTTP hop. Generate ephemeral keys and synthetic tokens. Show the baseline, a failed rollout, and a replay after one change.
2. **Bring a configuration.** Accept a small declarative file with supported algorithms, token lifetime, key refresh policy, clock tolerance, claim sizes and header limits. Clearly label declared assumptions, simulated behavior and observations from a real adapter separately. No uploading code or pasting tokens. No arbitrary remote targets.
3. **Test time and order.** Use a controllable clock. Issue tokens before the switch, during the switch and immediately before rollback. Try several predefined deployment orders. On each transition, check both valid users and requests that policy says to reject. Report the first failure with timestamp, service, expected result, actual result and repeatable test.
4. **Return evidence.** Emit a local HTML timeline and machine-readable CI result. Distinguish passed, failed and untested. Return “no passing order found among those tested” when appropriate. Never loosen an algorithm policy to make tests pass.

**Example rollback** — The last ML-DSA token is issued at 10:07 with a 15-minute lifetime. At 10:08 the issuer returns to RSA under an approved rollback policy. Reverting the verifier to RSA-only at 10:08 strands a valid user until 10:22, assuming zero clock tolerance and no revocation. Test keeping the new verification support until the last permitted token expires. If policy forbids that overlap, report the conflict and the need for reauthentication. Emergency key compromise is outside this planned-change model.

**Success criteria** — Show that both endpoint versions pass independently while the intermediate sequence fails. Reproduce at least one transport failure and one time-dependent failure. Compare predictions with real local requests on a version-pinned adapter. Reject altered signatures, expired tokens, wrong issuers, wrong audiences and algorithms outside configured policy. Record missed cases and false alarms. Ask three maintainers to run the demo unaided and explain which component must change first. Target five minutes to a first useful finding.

**Trust boundary** — Use maintained JOSE libraries for product verification. Follow [RFC 9964](https://www.rfc-editor.org/rfc/rfc9964.html) for ML-DSA representation and [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725) for JWT validation. Keep keys separate by algorithm. Pin dependencies, publish the source and test fixtures, redact reports, avoid telemetry, and keep the tool outside the production login path. A pass applies only to tested configurations. The experiment above is not a production JWT implementation.

## Reading and Scopus plan

- [NIST CSWP 39](https://www.nist.gov/publications/considerations-achieving-crypto-agility-strategies-and-practices) frames the goal of preserving operations and security during changes.
- [IEEE ISDFS 2026 review of web authentication migration](https://doi.org/10.1109/ISDFS69419.2026.11459000) identifies size and federation issues. Only the abstract was reviewed. Check the full text for rollout tests and follow its citations. The paper predates the publication of RFC 9964.
- [PQCMigrate-Bench](https://arxiv.org/abs/2612.06106) and [a survey of AI-assisted migration](https://arxiv.org/abs/2612.11211) are recent preprints. Their abstracts motivate checking behavior across components independently of code changes. They do not establish the novelty of this project.

Open [Scopus Advanced Search](https://www.scopus.com/search/form.uri?display=advanced) through university access. Run each query separately. [Elsevier search help](https://service.elsevier.com/app/answers/detail/a_id/11365/supporthub/scopus/). These queries were prepared for follow-up and have not been run in Scopus.

**1. Authentication migration**

```text
TITLE-ABS-KEY(("post-quantum" OR "post quantum" OR "ML-DSA" OR Dilithium) AND ("OpenID Connect" OR OIDC OR OAuth OR "JSON Web Token" OR JWT OR JOSE))
```

**2. Rotation and rollback, including classical systems**

```text
TITLE-ABS-KEY(("key rotation" OR "key rollover" OR JWKS OR "signing key") AND (JWT OR OAuth OR OIDC OR "OpenID Connect" OR "federated identity") AND (cache* OR interoperab* OR availab* OR rollback OR deploy* OR test*))
```

**3. Prior work on automated sequencing**

```text
TITLE-ABS-KEY(("crypto agility" OR "cryptographic agility" OR "cryptographic migration" OR "post-quantum migration") AND ("rolling upgrade" OR rollout OR rollback OR coexistence OR "migration planning" OR "compatibility testing" OR "deployment order"))
```

Start with the IEEE review and its citing papers. Export titles, abstracts, year and DOI. Record whether each work tests real software, mixed versions, cache timing, transport limits, pending sessions and rollback. If another tool already does these together, evaluate whether a reproducible cross-library test fixture would be a more useful contribution.

For the challenge, retain the dated experiment, failed cases, design decisions and actual Codex model and effort records as the project progresses. This note is initial research only.
