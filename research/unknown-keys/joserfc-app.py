# A small Python app that checks logins with joserfc, the library that Authlib uses. It reads the key list for each login.
#
#   python -m venv tmp/joserfc-app
#   tmp/joserfc-app/bin/pip install "joserfc==1.8.0"      (Windows: tmp\joserfc-app\Scripts\pip)
import json
import os
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib.metadata import version

from joserfc import jwt
from joserfc.jwk import KeySet

JWKS_URL = os.environ.get("JWKS_URL", "http://127.0.0.1:4310/keys")
ISSUER = os.environ.get("ISSUER", "http://127.0.0.1:4310")
AUDIENCE = os.environ.get("AUDIENCE", "my-app")
PORT = int(os.environ.get("PORT", "3000"))
rules = jwt.JWTClaimsRegistry(iss={"essential": True, "value": ISSUER}, aud={"essential": True, "value": AUDIENCE})


class App(BaseHTTPRequestHandler):
    def do_GET(self):
        status = 401
        token = self.headers.get("Authorization", "").removeprefix("Bearer ")
        try:
            if token:
                with urllib.request.urlopen(JWKS_URL) as answer:
                    keys = KeySet.import_key_set(json.load(answer))
                rules.validate(jwt.decode(token, keys, algorithms=["RS256"]).claims)
                status = 200
        except Exception as error:  # Any problem refuses the login, as login middleware does.
            print(type(error).__name__, error, flush=True)
        self.send_response(status)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *args):
        pass


print(f"Sample Python app with joserfc {version('joserfc')} is running at http://127.0.0.1:{PORT}/api/me")
ThreadingHTTPServer(("127.0.0.1", PORT), App).serve_forever()
