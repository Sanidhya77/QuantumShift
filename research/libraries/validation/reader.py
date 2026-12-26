"""Each process reads one synthetic input. Do not print token data or exception messages."""
import json
import sys
import urllib.request
from importlib.metadata import version
from pathlib import Path

sys.path.insert(0, str(Path.cwd() / "python"))
urllib.request.install_opener(urllib.request.build_opener(urllib.request.ProxyHandler({})))
case = json.load(sys.stdin)
name, token, url = case["reader"], case["token"], case["url"]
if version(name) != case["version"]:
    raise RuntimeError("Version mismatch")
options = dict(algorithms=["RS256"], audience=case["audience"], issuer=case["issuer"])


def observe():
    if name == "PyJWT":
        import jwt
        try:
            key = jwt.PyJWKClient(url).get_signing_key_from_jwt(token)
            return jwt.decode(token, key.key, **options)
        except jwt.InvalidSignatureError:
            return "rejected"

    with urllib.request.urlopen(url, timeout=8) as response:
        keys = response.read().decode("utf-8")
    if name == "python-jose":
        from jose import jwt, exceptions
        try:
            return jwt.decode(token, keys, **options)
        except exceptions.JWKError as error:
            if "Incorrect key type" in str(error) and "AKP" in str(error):
                return "unsupported-key"
            raise
        except exceptions.JWTError as error:
            if "Signature verification failed" in str(error):
                return "rejected"
            raise
    if name == "jwcrypto":
        from jwcrypto import jwk, jwt, jws
        try:
            key_set = jwk.JWKSet.from_json(keys)
        except jwk.InvalidJWKType as error:
            if "AKP" in str(error):
                return "unsupported-key"
            raise
        obj = jwt.JWT(jwt=token, algs=["RS256"], expected_type="JWS",
                      check_claims={"iss": case["issuer"], "aud": case["audience"], "exp": None})
        try:
            obj.validate(key_set)
            return json.loads(obj.claims)
        except (jws.InvalidJWSSignature, jwt.JWTMissingKey):
            return "rejected"
    raise ValueError("Unknown reader")


try:
    result = observe()
    if isinstance(result, dict):
        result = "accepted" if result.get("sub") == "repeat-user" else "inconclusive"
    print(result)
except Exception:
    print("inconclusive")
