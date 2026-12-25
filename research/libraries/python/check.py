# One login checked by one Python library, in a new process. Prints ACCEPTED or REFUSED with the reason.
import json
import os
import urllib.request

LIBRARY, URL, ISSUER, AUDIENCE, TOKEN = (os.environ[k] for k in ("LIBRARY", "JWKS_URL", "ISSUER", "AUDIENCE", "TOKEN"))


def key_list():
    with urllib.request.urlopen(URL) as answer:
        return json.load(answer)


def pyjwt():
    import jwt
    key = jwt.PyJWKClient(URL).get_signing_key_from_jwt(TOKEN).key
    jwt.decode(TOKEN, key, algorithms=["RS256"], issuer=ISSUER, audience=AUDIENCE)


def python_jose():
    from jose import jwt
    jwt.decode(TOKEN, key_list(), algorithms=["RS256"], issuer=ISSUER, audience=AUDIENCE)


def authlib():
    from authlib.jose import JsonWebKey, JsonWebToken
    claims = JsonWebToken(["RS256"]).decode(
        TOKEN, JsonWebKey.import_key_set(key_list()),
        claims_options={"iss": {"essential": True, "value": ISSUER}, "aud": {"essential": True, "value": AUDIENCE}})
    claims.validate()


def joserfc():
    from joserfc import jwt
    from joserfc.jwk import KeySet
    token = jwt.decode(TOKEN, KeySet.import_key_set(key_list()), algorithms=["RS256"])
    jwt.JWTClaimsRegistry(iss={"essential": True, "value": ISSUER}, aud={"essential": True, "value": AUDIENCE}).validate(token.claims)


def jwcrypto():
    from jwcrypto import jwk, jwt
    jwt.JWT(jwt=TOKEN, key=jwk.JWKSet.from_json(json.dumps(key_list())), algs=["RS256"],
            check_claims={"iss": ISSUER, "aud": AUDIENCE, "exp": None})


try:
    globals()[LIBRARY.replace("-", "_")]()
    print("ACCEPTED")
except Exception as error:
    print("REFUSED", type(error).__name__ + ":", str(error).split("\n")[0])
