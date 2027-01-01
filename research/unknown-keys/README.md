# Made-up keys against two Python libraries

1 January 2027 · Linux, Node 24.13.0, Python 3 · one app for each library, each restarted for every key list

`check-app --unknown-keys` puts keys in the list that no library can know. This run shows that it finds a real fault, and that it stays quiet where there is none.

| Library | Six checks | New key type | New quantum-safe algorithm | New elliptic curve | Result |
|---|---|---|---|---|---|
| joserfc 1.8.0 | All pass | Skipped | Skipped | **Every login refused** | Not ready, exit 2 |
| PyJWT 2.15.1 | All pass | Skipped | Skipped | Skipped | Ready, exit 0 |

joserfc raises a `KeyError` while it reads an EC key on a curve that it does not know, so the whole list fails. It skips ML-DSA-44, so the six checks alone call this app ready.

We did not find this fault first. The [OSKAN survey](https://github.com/dickhardt/oskan/blob/main/jwks-library-survey.md) of December 2026 lists it, with the open issue in joserfc, and reports the same kind of failure in other libraries. We have not tested those.

## Reproduce it

```sh
python -m venv tmp/joserfc-app
tmp/joserfc-app/bin/pip install "joserfc==1.8.0" "pyjwt[crypto]==2.15.1"
node cli.mjs check-app --accept rsa --unknown-keys --url http://127.0.0.1:3000/api/me --start "tmp/joserfc-app/bin/python research/unknown-keys/joserfc-app.py"
node cli.mjs check-app --accept rsa --unknown-keys --url http://127.0.0.1:3000/api/me --start "tmp/joserfc-app/bin/python examples/apps/python-app.py"
```

On Windows, use `tmp\joserfc-app\Scripts\python`.

## Limits

Two libraries, one version and one small app each. The 27-library study used ML-DSA-44 only and was not run again with made-up keys.
