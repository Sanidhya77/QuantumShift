# A small Python app that checks logins with PyJWT. It shows that the check works on apps that are not JavaScript.
#
#   python -m venv tmp/python-app
#   tmp/python-app/bin/pip install "pyjwt[crypto]==2.4.0"      (Windows: tmp\python-app\Scripts\pip)
#   tmp/python-app/bin/python examples/apps/python-app.py      (Windows: tmp\python-app\Scripts\python)
#
# PyJWT 2.3.0 and 2.4.0 reject a key list with an ML-DSA key in it. 2.5.0 and 2.15.1 skip that key.
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import jwt

JWKS_URL = os.environ.get("JWKS_URL", "http://127.0.0.1:4310/keys")
ISSUER = os.environ.get("ISSUER", "http://127.0.0.1:4310")
AUDIENCE = os.environ.get("AUDIENCE", "my-app")
PORT = int(os.environ.get("PORT", "3000"))
keys = jwt.PyJWKClient(JWKS_URL)


class App(BaseHTTPRequestHandler):
    def do_GET(self):
        status = 401
        try:
            token = self.headers.get("Authorization", "").removeprefix("Bearer ")
            if token:
                key = keys.get_signing_key_from_jwt(token).key
                jwt.decode(token, key, algorithms=["RS256"], issuer=ISSUER, audience=AUDIENCE)
                status = 200
        except (jwt.PyJWTError, OSError):
            pass
        self.send_response(status)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *args):
        pass


print(f"Sample Python app with PyJWT {jwt.__version__} is running at http://127.0.0.1:{PORT}/api/me")
ThreadingHTTPServer(("127.0.0.1", PORT), App).serve_forever()
