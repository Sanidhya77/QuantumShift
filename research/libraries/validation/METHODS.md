# How the 27 readers use their libraries

Reviewed 26 December 2026. This checks which API the original adapters call. The linked documentation and upstream implementations describe those APIs. They do not establish the result of running a particular version. Some links track current documentation. I checked the installed historical packages for the six repeated readers, without attempting to certify every API option across all 54 original observations.

[RFC 7517 §5](https://www.rfc-editor.org/rfc/rfc7517#section-5) recommends ignoring individual keys with unrecognized key types. Compatibility here means a previously valid RS256 login still verifies when an AKP public key joins the set. Reading a set, resolving a key and validating the JWT are separate operations. Refusing the input at any of them prevents a successful login. The result does not establish where every refusal originated.

## Independently executed readers

| Reader | API evidence | What was exercised |
|---|---|---|
| node-jose | [Cisco keystore and JWS verification](https://github.com/cisco/node-jose) | Import the complete set with `JWK.asKeyStore`, then call `JWS.createVerify`. The original checks JWS only. The repeat also compares the verified payload with the fixture's claims. |
| python-jose | [JWT decoding](https://github.com/mpdavis/python-jose/blob/3.5.0/jose/jwt.py) and [key iteration](https://github.com/mpdavis/python-jose/blob/3.5.0/jose/jws.py) | The upstream decoder accepts a JWK set. The repeat passes serialized JSON where the original gave a mapping. Both let the library process the whole set. |
| jwcrypto | [JWKSet import](https://jwcrypto.readthedocs.io/en/latest/jwk.html) and [JWT validation](https://jwcrypto.readthedocs.io/en/latest/jwt.html) | The original passes the key set at construction. The repeat imports the set and calls `validate` explicitly. |
| jose | [Remote JWKS](https://github.com/panva/jose/blob/main/docs/jwks/remote/functions/createRemoteJWKSet.md) and [jwtVerify](https://github.com/panva/jose/blob/main/docs/jwt/verify/functions/jwtVerify.md) | Verify using the remote resolver. The repeat explicitly limits the algorithm to RS256. |
| jsonwebtoken with jwks-rsa | [Verification callback](https://github.com/auth0/node-jsonwebtoken) and [key retrieval](https://github.com/auth0/node-jwks-rsa) | The original decodes the header to get a key ID before verification. The repeat resolves the same ID in the verification callback with client caching off. No authorization decision uses unverified claims. |
| PyJWT | [PyJWKClient](https://pyjwt.readthedocs.io/en/stable/usage.html) | Use the remote signing-key lookup, then decode with the selected key and explicit algorithm, issuer and audience. |

## Static review only

The other 21 integrations below were read against the listed references. None was executed in this repeat. The original harness uses loopback HTTP. Documentation examples often show external HTTPS. Results cannot establish transport compatibility in production.

| Original adapter | Library and reference | Scope and caveat |
|---|---|---|
| [Node](../node/check.mjs) | [express-oauth2-jwt-bearer](https://auth0.github.io/node-oauth2-jwt-bearer/interfaces/AuthOptions.html) | Supplies issuer, audience, JWKS URI and algorithm to middleware. The request is a stand-in for Express. |
| Node | [fast-jwt](https://github.com/nearform/fast-jwt) with [get-jwks](https://github.com/nearform/get-jwks) | Supplies a key callback with issuer, key ID and algorithm. |
| Node | [aws-jwt-verify](https://github.com/awslabs/aws-jwt-verify) | Calls the documented cache API on an already fetched set. The library's HTTPS download path was not measured. |
| [Python](../python/check.py) | [Authlib set import](https://github.com/authlib/authlib/blob/v1.4.0/authlib/jose/rfc7517/jwk.py) and [JWT](https://docs.authlib.org/en/latest/jose/jwt.html) | Imports the full set before decoding, then validates claims. Limited to the authlib.jose module. |
| Python | [joserfc key sets](https://jose.authlib.org/en/guide/jwk/) and [claim registry](https://jose.authlib.org/en/guide/jwt/) | Imports the entire set and applies the registry after decoding. |
| [Go](../go/go-jose.go) | [go-jose](https://pkg.go.dev/github.com/go-jose/go-jose/v4) | Deserializes the set, looks up the key ID and uses the first match. The fixture has unique IDs. |
| [Go](../go/go-oidc.go) | [go-oidc](https://pkg.go.dev/github.com/coreos/go-oidc/v3/oidc) | Uses a remote set directly with a configured verifier. No provider discovery. |
| [Go](../go/golang-jwt.go) | [golang-jwt with keyfunc](https://pkg.go.dev/github.com/MicahParks/keyfunc/v3) | The default context-based provider supplies the key function. The jwkset dependency can affect results. |
| [Go](../go/now/jwx.go) | [jwx](https://pkg.go.dev/github.com/lestrrat-go/jwx/v3/jwt) | Fetches the set and parses with it. The additional lenient parsing trial stays separate. |
| [Go](../go/now/go-jwt-middleware.go) | [Auth0 middleware](https://pkg.go.dev/github.com/auth0/go-jwt-middleware/v3/jwks) | Caching provider with a custom key URI. The [older adapter](../go/2024/go-jwt-middleware.go) uses the v2 constructor. |
| [Java](../java/Check.java) | [Nimbus](https://connect2id.com/products/nimbus-jose-jwt/examples/validating-jwt-access-tokens) | Configures a JWT processor with a remote source, RS256 selector and claims verifier. |
| Java | [Spring Security](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html) | Builds a Nimbus decoder from a JWKS URI and checks audience separately. These two Java observations share underlying technology. |
| Java | [jose4j](https://javadoc.io/static/org.bitbucket.b_c/jose4j/0.9.6/org/jose4j/keys/resolvers/HttpsJwksVerificationKeyResolver.html) | Uses the remote JWKS resolver with a JWT consumer. |
| Java | [Auth0 java-jwt with jwks-rsa](https://github.com/auth0/jwks-rsa-java) | Fetches the public key by ID before RSA verification. |
| Java | [JJWT](https://github.com/jwtk/jjwt) | Uses the JWK set parser and a custom key locator with a signed claims parser. |
| [Ruby](../ruby/check.rb) | [ruby-jwt](https://github.com/jwt/ruby-jwt) | Gives the decoded set to the JWKS option with an algorithm list. |
| Ruby | [json-jwt](https://github.com/nov/json-jwt) and [its set implementation](https://github.com/nov/json-jwt/blob/master/lib/json/jwk/set.rb) | Wraps the whole set before decode. Claims are checked by the adapter. The short README does not show this exact combination. |
| [PHP](../php/check.php) | [Firebase PHP-JWT](https://github.com/firebase/php-jwt) | Parses the key set, decodes and checks the returned claims. |
| PHP | [web-token JWT](https://github.com/web-token/jwt-framework/blob/4.0.x/src/Library/Signature/JWSVerifier.php) | Verifies a compact JWS with a key set and checks claims separately. |
| [C#](../dotnet/Program.cs) | [Microsoft IdentityModel](https://github.com/AzureAD/azure-activedirectory-identitymodel-extensions-for-dotnet/blob/dev/src/Microsoft.IdentityModel.Tokens/JsonWebKeySet.cs) | Calls `GetSigningKeys` and supplies those keys to token validation. |
| [Rust](../rust/src/main.rs) | [jsonwebtoken](https://docs.rs/jsonwebtoken/latest/jsonwebtoken/struct.DecodingKey.html) | Parses the JWK set, selects by key ID and makes a decoding key before validation. |

I found no demonstrated API mismatch requiring a change to a measured row. Preloading a cache, simulating an Express request, validating claims separately and sharing dependencies limit what the numbers mean. The 27 entries count integrations, not 27 independent parser implementations.
