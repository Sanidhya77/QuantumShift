# Milestone 31 · Keys that nobody knows, and stronger ML-DSA keys

1 January 2027 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.13.0

**An app can pass all six switch checks and still lock everyone out when the next new kind of key arrives. QuantumShift can now find that. It can also run its checks with ML-DSA-65 and ML-DSA-87.**

## What changed

- `check-app --unknown-keys` adds three made-up keys to the list: a key type, a quantum-safe algorithm and an elliptic curve that do not exist. Their names are random in each run. [`src/check/unknown.mjs`](../src/check/unknown.mjs) holds them.
- All three are tried together first, which costs one extra key list for a good app. If logins then fail, a normal list must make them work again before each key is tried alone. Without that recovery the result is "not proven".
- A spare login key, new in each list, shows that the app really uses the list and not an older one it remembers.
- `check-app --new-alg` takes ML-DSA-44, ML-DSA-65 or ML-DSA-87. A signature of either larger key is longer than one cookie can hold, and the report says so.
- Both choices are under **More settings** on the Check screen, and the results are on the Fix screen and in the saved report.
- [`examples/apps/only-known.mjs`](../examples/apps/only-known.mjs) is a sample that passes the switch and breaks on the made-up keys.

## What it found

joserfc 1.8.0 passes the six checks and refuses every login when the list holds a made-up elliptic curve. PyJWT 2.15.1 skips all three. [See the run](../research/unknown-keys/README.md). The OSKAN survey had already reported the joserfc fault.

## Tests

217 unit tests, 15 browser checks of the local site and the hosted browser check pass on Linux, Node 24.13.0.

## Limits

- Both features are in the local edition and the command line. The hosted demo does not offer them.
- The scan, the 27-library study and the switch plan still cover ML-DSA-44 only.
- An app that keeps its old list after a failure must be restarted for each key list. With `--start`, QuantumShift does that.
- Not run on Windows yet.
