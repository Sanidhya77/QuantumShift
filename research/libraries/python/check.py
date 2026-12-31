# One login checked by one Python library, in a new process. Prints ACCEPTED or REFUSED with the reason.
import json
import os
import urllib.request

LIBRARY, URL, ISSUER, AUDIENCE, TOKEN = (os.environ[k] for k in ("LIBRARY", "JWKS_URL", "ISSUER", "AUDIENCE", "TOKEN"))

# BARE is for research/library-attacks: no allowed algorithm is named, where the library lets you leave it out.
BARE = bool(os.environ.get("BARE"))
RS256 = None if BARE else ["RS256"]
# START_TIME turns on the check of nbf, and NO_KEY calls Authlib in the way that CVE-2026-27962 needs.
START_TIME, NO_KEY = (bool(os.environ.get(name)) for name in ("START_TIME", "NO_KEY"))


def key_list():
    with urllib.request.urlopen(URL) as answer:
        return json.load(answer)


def pyjwt():
    import jwt
    key = jwt.PyJWKClient(URL).get_signing_key_from_jwt(TOKEN).key
    jwt.decode(TOKEN, key, algorithms=["RS256"], issuer=ISSUER, audience=AUDIENCE)


def python_jose():
    from jose import jwt
    jwt.decode(TOKEN, key_list(), algorithms=RS256, issuer=ISSUER, audience=AUDIENCE)


def authlib():
    from authlib.jose import JsonWebKey, JsonWebSignature, JsonWebToken, jwt
    if NO_KEY:
        JsonWebSignature().deserialize_compact(TOKEN, None)
        return
    claims = (jwt if BARE else JsonWebToken(["RS256"])).decode(
        TOKEN, JsonWebKey.import_key_set(key_list()),
        claims_options={"iss": {"essential": True, "value": ISSUER}, "aud": {"essential": True, "value": AUDIENCE}})
    claims.validate()


def joserfc():
    from joserfc import jwt
    from joserfc.jwk import KeySet
    token = jwt.decode(TOKEN, KeySet.import_key_set(key_list()), algorithms=RS256)
    jwt.JWTClaimsRegistry(iss={"essential": True, "value": ISSUER}, aud={"essential": True, "value": AUDIENCE}).validate(token.claims)


def jwcrypto():
    from jwcrypto import jwk, jwt
    if START_TIME:
        claims = json.loads(jwt.JWT(jwt=TOKEN, key=jwk.JWKSet.from_json(json.dumps(key_list())), algs=RS256).claims)
        if claims["iss"] != ISSUER or claims["aud"] != AUDIENCE or "exp" not in claims:
            raise ValueError("wrong claims")
        return
    jwt.JWT(jwt=TOKEN, key=jwk.JWKSet.from_json(json.dumps(key_list())), algs=RS256,
            check_claims={"iss": ISSUER, "aud": AUDIENCE, "exp": None})


try:
    globals()[LIBRARY.replace("-", "_")]()
    print("ACCEPTED")
except Exception as error:
    print("REFUSED", type(error).__name__ + ":", str(error).split("\n")[0])
