# Does it hold up with a real login server?

Tested 1 January 2027 with Claude, not Codex · Claude Opus 5.6 · authentik 2026.11.1 in Docker on Linux, Node.js 24.24.0

**Yes for the keys and logins, but the switch itself needs care.** [authentik](https://goauthentik.io/blog/2026-12-04-authentik-version-2026-11/) is an open-source login server that can sign logins with ML-DSA-44, 65 and 87. A test person signed in with a name and password, and we used the logins that authentik issued.

1. **Changing the signing key in authentik locks people out at once.** One authentik app publishes one signing key. The RSA key leaves the list at the moment the new key joins it, so a login from a minute earlier is refused.
2. **Publishing both keys first avoids that**, as QuantumShift's switch plan says. authentik cannot do it for one app by itself. It worked with a small joined key list in front.
3. **A quantum-safe login from authentik does not fit in one cookie.** It has 4,373 characters with the usual name and email details. Browsers stop at 4,096.
4. **authentik passed QuantumShift's six checks** when it was the app that reads the logins. It refused every login with a forged signature.

## The logins

| Signed with | Access token | ID token | Fits in one cookie | `check-key` says |
|---|---|---|---|---|
| RS256 | 1,808 | 1,670 | Yes | Not quantum-safe |
| ML-DSA-44 | 4,373 | 4,229 | No | Quantum-safe |
| ML-DSA-65 | 5,558 | 5,414 | No | Quantum-safe |
| ML-DSA-87 | 7,316 | 7,172 | No | Quantum-safe |

Sizes are in characters, for one person with no groups and the scopes `openid email profile`. The `jose` library verified each access token against authentik's own key list.

**This showed a gap in our own check, now closed.** QuantumShift's test login was short. A sample app that keeps the login in a cookie was Ready with it, and would have failed with real logins.

| Test login for the same cookie app | Quantum-safe login | Result |
|---|---|---|
| Short, as before (`--login-length 0`) | 3,443 | Ready |
| Short, with the details that authentik adds | 4,143 | Not ready |
| Normal test login now | 4,374 | Not ready |

Test logins are now as long as the one from authentik. If your logins are shorter, set their length with `--login-length`.

## The switch

Each app was restarted before each question, so it held no old key list. "Old" is an RSA login from before the switch, and it was still valid. "New" is an ML-DSA-44 login from after it.

| Sample app | authentik alone: old | New | Both keys published: old | New |
|---|---|---|---|---|
| Accepts both keys | **Refused** | Accepted | Accepted | Accepted |
| Accepts RSA only | **Refused** | Refused | Accepted | Refused |
| Python, PyJWT 2.15.1, RSA only | **Refused** | Refused | Accepted | Refused |
| Python, PyJWT 2.4.0, RSA only | **Refused** | Refused | **Refused** | Refused |
| Stops at an unknown key | **Refused** | Refused | **Refused** | Refused |

- The order of the two keys made no difference for these five apps.
- PyJWT 2.4.0 and the last sample failed as soon as the new key was published, while RSA still signed. That is the lockout QuantumShift looks for.
- Switching authentik back to RSA turned it around: old logins worked again, and the new ones were refused. With both keys published, the app that accepts both kept accepting both.

**What to do with authentik**

1. Update your apps, and run the QuantumShift check on each one.
2. Make the ML-DSA-44 certificate and give it to a second, unused authentik app. That app's key list then shows the new key.
3. Serve both key lists joined as one, and point your apps at it. Apps that find the key list through authentik's discovery page need a setting for this.
4. Wait until every app has the new list, then change the signing key of the real app.
5. Remove the RSA key when the last RSA login has run out.

If you can accept that everyone signs in again, change the key at a quiet time instead. The apps must still accept ML-DSA first.

## authentik as the app under test

authentik can also accept logins from another login server that it trusts, for programs that sign in. We gave it QuantumShift's key list and ran `check-app --attacks` against it, through a small page in [gate-app.mjs](gate-app.mjs).

| Setup | Six checks | Forged logins that got in |
|---|---|---|
| As installed | All passed | Made for another app, from another issuer |
| With a rule on issuer and audience | All passed | None |

The two that got in are not a forged signature. The trusted key signed them, and authentik leaves the issuer and audience to a rule that you write. [Its guide](https://docs.goauthentik.io/add-secure-apps/providers/oauth2/machine_to_machine/) shows one for the issuer. Add both if the same key signs logins for more than one app.

## Repeat it

```sh
npm ci --ignore-scripts
bash research/authentik/start.sh
node research/authentik/run.mjs > research/authentik/results.json
bash research/authentik/start.sh stop
```

Keep ports 3000, 3100 to 3120, 4310 and 9000 free. The first start takes one or two minutes and the run about half a minute. Set `OLD_PYJWT` and `NEW_PYJWT` to two Python programs with PyJWT 2.4.0 and 2.15.1 to include them. The numbers are in [results.json](results.json). It holds no logins and no keys.

## Limits

- One version of authentik, one person and five small sample apps. Real apps may remember an old key list for a while, which delays the lockout and does not prevent it.
- The joined key list was a few lines of test code, not something to run in production.
- The switch was tested with ML-DSA-44 only. QuantumShift's app check also ran only with that size here.
- We did not test refresh tokens, encrypted tokens, or authentik's own proxy.
- One authentik app publishing one signing key was read in [its source](https://github.com/goauthentik/authentik/blob/version/2026.11.1/authentik/providers/oauth2/views/jwks.py) and seen in the test. A later version may change it.
