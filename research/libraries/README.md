# Which login libraries break when a quantum-safe key is added?

Tested 25 December 2026 with Claude, not Codex · Claude Opus 5.6 · Ubuntu 24.04, Node.js 24.24.0

**In the December 2024 snapshot, 12 of 27 integrations refused a normal RSA login in at least one mixed key order. In the December 2026 snapshot, 4 of 27 did.**

The key list standard, [RFC 7517, section 5](https://www.rfc-editor.org/rfc/rfc7517#section-5), recommends ignoring keys of an unfamiliar type. Ten older integrations refused both orders and two depended on order. In the newer snapshot three refused both orders and one depended on order.

**Independent repeat on Windows, 26 December.** [Milestone 18](../../challenge/MILESTONE-18.md) independently exercised six of these integrations across both snapshots. All 12 reader-edition results matched, including the direction of the order effect. See the [protocol](validation/PROTOCOL.md), [API review](validation/METHODS.md) and [measurements](validation/observations.json).

| Language | Library | Version, December 2024 | RSA login | Newest version | RSA login |
|---|---|---|---|---|---|
| JavaScript | jose | 5.9.6 | Kept working | 6.3.1 | Kept working |
| JavaScript | jsonwebtoken with jwks-rsa | 9.0.2 with 3.1.0 | Kept working | 9.0.3 with 4.1.0 | Kept working |
| JavaScript | express-oauth2-jwt-bearer | 1.6.0 | Kept working | 1.11.0 | Kept working |
| JavaScript | fast-jwt with get-jwks | 5.0.2 with 11.0.0 | Kept working | 6.3.8 with 11.0.3 | Kept working |
| JavaScript | aws-jwt-verify | 4.0.1 | Kept working | 5.2.1 | Kept working |
| JavaScript | node-jose | 2.2.0 | **Refused** | 2.2.0 | **Refused** |
| Python | PyJWT | 2.10.1 | Kept working | 2.15.1 | Kept working |
| Python | python-jose | 3.3.0 | **Refused if the new key came first** | 3.5.0 | **Refused if the new key came first** |
| Python | Authlib, its authlib.jose module | 1.4.0 | **Refused** | 1.10.0 | **Refused** |
| Python | joserfc | 1.0.1 | **Refused** | 1.8.0 | Kept working |
| Python | jwcrypto | 1.5.6 | **Refused** | 1.6.4 | Kept working |
| Go | go-jose | 4.0.4 | **Refused** | 4.1.9 | Kept working |
| Go | go-oidc | 3.11.0 | **Refused** | 3.22.0 | Kept working |
| Go | golang-jwt with keyfunc | 5.2.1 with 3.3.5 | **Refused if the new key came first** | 5.4.0 with 3.9.2 | Kept working |
| Go | jwx | 2.1.3 | **Refused** | 3.5.2 | **Refused** |
| Go | Auth0 go-jwt-middleware | 2.2.2 | **Refused** | 3.4.1 | Kept working |
| Java | Nimbus JOSE+JWT | 9.48 | Kept working | 10.11.1 | Kept working |
| Java | Spring Security | 6.4.2 | Kept working | 7.2.1 | Kept working |
| Java | jose4j | 0.9.6 | Kept working | 0.9.7 | Kept working |
| Java | Auth0 java-jwt with jwks-rsa | 4.4.0 with 0.22.1 | Kept working | 4.6.2 with 0.24.3 | Kept working |
| Java | JJWT | 0.12.6 | Kept working | 0.13.0 | Kept working |
| Ruby | ruby-jwt | 2.9.3 | **Refused** | 3.5.0 | Kept working |
| Ruby | json-jwt | 1.16.7 | Kept working | 1.17.2 | Kept working |
| PHP | Firebase PHP-JWT | 6.10.2 | Kept working | 7.3.1 | Kept working |
| PHP | web-token JWT | 4.0.1 | Kept working | 4.4.0 | Kept working |
| C# | Microsoft IdentityModel | 8.3.0 | Kept working | 8.26.0 | Kept working |
| Rust | jsonwebtoken | 9.3.0 | **Refused** | 12.0.0 | Kept working |

## Which release fixed it?

Eight libraries failed in December 2024 and work today. "Update" is only useful advice with a version number, so we tested every release in between, and PyJWT from 2.0.0. That is 137 releases, all on 25 December 2026. The results are in [releases.json](releases.json).

| Library | Still fails | First that kept working | Every later release worked too |
|---|---|---|---|
| PyJWT | 2.4.0 | **2.5.0** | Yes |
| joserfc | 1.7.4 | **1.7.5** | Yes |
| jwcrypto | 1.5.8 | **1.5.9** | Yes |
| go-jose 4 | 4.1.7 | **4.1.8** | Yes |
| go-oidc 3 | 3.19.0 | **3.20.0** | Yes |
| keyfunc 3 | 3.6.1, if the new key comes first | **3.6.2** | Yes |
| Auth0 go-jwt-middleware 2 | 2.3.1 | **2.3.2** | Yes, for version 2 |
| Auth0 go-jwt-middleware 3 | 3.4.0 | **3.4.1** | Yes |
| ruby-jwt | 3.2.0 | **3.3.0** | Yes |
| jsonwebtoken for Rust | 10.4.0 | **11.0.0** | Yes |

Moving Auth0's middleware from 2.3.2 to 3.0.0 brings the fault back. go-oidc and keyfunc leave the key list to another module: go-oidc 3.15.0 kept working with go-jose 4.1.9, and keyfunc 3.6.1 with jwkset 0.13.0. Go projects can update only that module.

```sh
node research/libraries/releases.mjs tmp/releases > research/libraries/releases.json
node cli.mjs scan path/to/your/project
```

The second command compares your own lock files with these results.

## What to do

- **Update** to the release in the table above, or a newer one. Eight of the 12 kept working after an update.
- **Authlib:** move from `authlib.jose` to joserfc. Authlib itself says so when you import it.
- **node-jose:** move to jose. The last release of node-jose is from February 2023.
- **jwx 3:** call `jwk.Configure(jwk.WithStrictKeySetParsing(false))`. With it, version 3.5.2 kept working.
- **python-jose:** pick the key by its name before you check the login, or publish the new key last. Both worked with 3.3.0 and 3.5.0.
- **If you publish the key list:** put the new key last. This alone saved both libraries that depend on the order.

## How it was tested

Each library checks one login in a new process, like an app that has just restarted. It does this four times:

1. Only the RSA key is in the list. The login must work, or the test proves nothing.
2. The new key is in the list, after the RSA key.
3. The new key is in the list, before the RSA key.
4. A fake login, signed with another RSA key under the same name. It must be refused, or the test proves nothing.

The keys and logins are made for each run and stay in memory. "Newest" means the newest release on 25 December 2026. "December 2024" means the newest release on 24 December 2024. This rule was fixed before the older versions were tested.

```sh
bash research/libraries/install.sh tmp/libraries
node research/libraries/run.mjs tmp/libraries > research/libraries/results.json
```

It needs Node.js, Python, Go, Java 17 with Maven, Ruby, PHP with Composer, .NET 8 and Rust. Nothing from it is part of the QuantumShift install.

## The errors

| Library | Version | Message |
|---|---|---|
| node-jose | 2.2.0 | `Error: unsupported key type` |
| python-jose | 3.3.0 | `JWKError: Incorrect key type. Expected: 'RSA', Received: AKP` |
| python-jose | 3.5.0 | `JWKError: Incorrect key type. Expected: 'RSA', Received: AKP` |
| Authlib, its authlib.jose module | 1.4.0 | `KeyError: 'AKP'` |
| Authlib, its authlib.jose module | 1.10.0 | `KeyError: 'AKP'` |
| joserfc | 1.0.1 | `ValueError: Invalid key type: "AKP"` |
| jwcrypto | 1.5.6 | `InvalidJWKType: Unknown type "AKP", valid types are: ['EC', 'RSA', 'oct', 'OKP']` |
| go-jose | 4.0.4 | `go-jose/go-jose: unknown json web key type 'AKP'` |
| go-oidc | 3.11.0 | `failed to verify signature: fetching keys oidc: failed to decode keys: got Content-Type = application/json, but could not unmarshal as JSON: go-jose/go-jose: unknown json web key type 'AKP'` |
| golang-jwt with keyfunc | 5.2.1 with 3.3.5 | `token is unverifiable: error while executing keyfunc: key not found "rsa-1" failed keyfunc: could not read JWK from storage` |
| jwx | 2.1.3 | `failed to unmarshal JWK set: failed to decode key #1 in "keys": invalid key type from JSON (AKP)` |
| jwx | 3.5.2 | `jwk.Parse: failed to unmarshal JWK set: failed to decode key #1 in "keys": jwk.ParseKey: invalid key type from JSON (AKP)` |
| Auth0 go-jwt-middleware | 2.2.2 | `failed to deserialize token claims: error getting the keys from the key func: could not decode jwks: go-jose/go-jose: unknown json web key type 'AKP'` |
| ruby-jwt | 2.9.3 | `JWT::JWKError: Key type AKP not supported` |
| jsonwebtoken | 9.3.0 | `unknown variant `ML-DSA-44`, expected one of `HS256`, `HS384`, `HS512`, `ES256`, `ES384`, `RS256`, `RS384`, `RS512`, `PS256`, `PS384`, `PS512`, `EdDSA`, `RSA1_5`, `RSA-OAEP`, `RSA-OAEP-256` at line 1 ` |

## Limits

- One common way to use each library, with its default settings. Other ways can give other results.
- aws-jwt-verify only downloads from HTTPS, so the test handed it the list as text.
- RSA logins only. This does not say which libraries accept quantum-safe logins.
- An app that is already running often keeps its old list for a while, so it can fail much later than the change. The [check in QuantumShift](../../README.md#check-your-own-app) shows this for your own app.
- The original matrix ran on Linux. The Windows repeat covers only the six readers above. Projects may have changed since.

## Related work

Others found the same fault. In October 2026 [Hidekazu Konishi tested go-jose 4.1.6 and aws-jwt-verify 5.2.1](https://hidekazu-konishi.com/entry/which_alg_a_jwt_library_accepts.html) with made-up keys, and read the change notes or code of 12 more. [ruby-jwt](https://github.com/jwt/ruby-jwt/pull/744), [Auth0's Go middleware](https://github.com/auth0/go-jwt-middleware/pull/492) and [Grafana](https://github.com/grafana/grafana/pull/140353) have pull requests about it.
