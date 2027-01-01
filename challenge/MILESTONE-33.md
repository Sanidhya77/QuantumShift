# Milestone 33 · A real login server, and test logins of a real length

1 January 2027 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.24.0

**QuantumShift works with the logins and keys of authentik 2026.11.1, a real login server. The test also showed that our own test login was too short, so some apps were Ready when they should not have been. That is fixed.**

## What changed

- [`research/authentik`](../research/authentik/README.md) starts a throwaway authentik, signs a test person in with RSA and all three sizes of ML-DSA, switches the signing key under five sample apps, and runs the six checks and the forged logins against authentik itself.
- Every test login now has at least 1,145 characters before its last dot, like the one from authentik. One neutral detail called `pad` fills the gap. Before, a quantum-safe test login had 3,443 characters. Now it has 4,374, and the real one had 4,373.
- `check-app --login-length` and **More settings** set another length. 0 turns the padding off. The report says what length it assumed, and how long a login may be to fit in the cookie.

## What it found

- An authentik app publishes one signing key, so changing it refuses all earlier logins at once. Publishing both keys first, with a joined key list, avoids that.
- An app that keeps logins in a cookie was Ready with the short test login. With the details that authentik adds, it was Not ready. It is now Not ready by default.

## Tests

218 unit tests, 15 browser checks of the local site and the hosted browser check pass on Linux, Node 24.24.0.

## Limits

- The normal length comes from one login server and one person without groups. Logins with many groups or roles are longer.
- An app with shorter logins in a cookie is Not ready until the person sets the length. We chose that over a wrong Ready.
- A login split over several cookies is still not tested.
- Nothing was pushed or deployed. Not run on Windows yet.
