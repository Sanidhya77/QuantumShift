# Which migration problem is worth solving?

18 December 2026 · Research note for the solo build challenge · No implementation decision yet

## Recommendation

Explore a local assistant that helps a maintainer plan, make and review a security-sensitive change. Start with authentication. A good first deliverable would be a small code change plus a regression test the maintainer can keep even after uninstalling the assistant. Include post-quantum signing as one supported target. Ordinary key rotation gives the same tests a use today.

The decisive question for a reviewer is **which requests change from accepted to denied or from denied to accepted, and did we authorize those changes?** The original software can itself be wrong. Compare both versions with the policy the maintainer approved.

## Six possible products

The assessments below weigh usefulness outside a demo, differentiation, ability to demonstrate correctness locally, and the work remaining in one month. They are judgments based on published documentation, not product benchmarks.

| Direction | Who benefits and what they receive | Closest precedent | Main obstacle | Recommendation |
|---|---|---|---|---|
| Broad repository audit and AI fixes | Security teams get an inventory and proposed pull requests | [Factory AI](https://github.com/Factory-AI/migrate-post-quantum) and [quantum-safe](https://github.com/DrCintas/quantum-safe) | Hard to establish completeness across languages, infrastructure and third-party services | Consume inventory reports later |
| Signing-key rotation and algorithm change | Maintainers get phased edits, session tests and a rollback decision | [JWTShield](https://www.jwtshield.com/) and [PQAuth](https://docs.pqauth.dev/security/migration-guide/) | Need to demonstrate a difference beyond snapshot comparison and a migration guide | Best fit for the existing Node prototype |
| Authentication library replacement | Developers get reviewed edits and tests for changes in claim validation and error handling | [Authlib migration guide](https://jose.authlib.org/en/migrations/authlib/) and [a real downstream migration issue](https://github.com/lightspeed-core/lightspeed-stack/issues/1537) | Another runtime and API mapping if we pursue Python first | Strong independent alternative for everyday use |
| Hybrid TLS and SSH migration | Operators get configuration patches and handshake results | [pqshift-scan](https://github.com/pqshift/pqshift-scan) | An existing project already demonstrates negotiated handshakes in CI | Integrate existing evidence if demand emerges |
| CI credentials to short-lived OIDC | Platform teams get workflow edits and an owner checklist for cloud trust | [GitHub OIDC guidance](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-cloud-providers) | A local YAML change alone cannot verify the cloud trust relationship | Separate product if maintainers prefer CI |
| General security dependency upgrades | Developers get an automated version update and code repairs | [OpenRewrite](https://github.com/openrewrite/rewrite) and [Emend](https://github.com/diyanbogdanov/emend) | Broad language support and existing alternatives. Green builds alone say little about access decisions | Borrow reusable migration recipes |

## Open-source projects and experiments to study

| Reference | What to learn | What to measure independently |
|---|---|---|
| [Cloudflare security-audit-skill](https://github.com/cloudflare/security-audit-skill) | Structured findings and a second check of each finding | Can someone reproduce a conclusion without trusting the model? |
| [Factory AI's migration skill](https://github.com/Factory-AI/migrate-post-quantum) | Closest workflow match. Audit, plan, approval, remediation and re-audit. Its evaluation section even describes unnecessary changes. | A compliant project should produce no patch. Measure this on a known-good sample. |
| [CBOMkit sonar-cryptography](https://github.com/cbomkit/sonar-cryptography) | Inventory extraction in supported languages | Can an imported inventory point to a specific change? A library occurrence alone is insufficient. |
| [panva/jose](https://github.com/panva/jose) and [its ML-DSA implementation commit](https://github.com/panva/jose/commit/25ddce491ba3968e8802db5913e49a52224246be) | Actual upstream change and a library already used in our demo | Library support and runtime support are distinct. Record both versions. |
| [Campbell's study](https://www.mdpi.com/2073-431X/15/9/625) and [replication package](https://doi.org/10.5281/zenodo.22700754) | Published Go migration and positive-control tests. The paper identifies a separate GPL license for the witness patch. | Use as a reference for fair evaluation. Avoid importing the witness into the project. |
| [pqc-jose-token-limits](https://github.com/Arpan0995/pqc-jose-token-limits) | Transport limits for signed tokens | Separate a request rejected at a gateway from one refused by a verifier. |
| [PQ migration lab](https://github.com/arboreng/pq-migration-lab) | Repeatable local experiments and checks that must reject a request | Confirm rejected controls fail for the expected reason. |

These are public references. No outside project was installed, tested or modified. A repository, published research artifact and an application migrating in production represent different evidence. No claim about the live migration status of a company follows from these examples.

## The contribution to validate

A developer asks for a signing change in a supported application. The tool shows the relevant file and lines and asks the owner to confirm the permitted overlap and retirement conditions. Before proposing a change, it writes down independent acceptance expectations. A human or agent can supply the candidate edit.

| Synthetic request | Before change | Approved overlap | Planned rollback during overlap | After final retirement |
|---|---|---|---|---|
| Unexpired RSA token from earlier login | Accept | Accept | Accept | Deny by policy |
| Unexpired target token | Deny | Accept | Accept until the approved deadline | Accept |
| Token with wrong audience | Deny | Deny | Deny | Deny |
| Expired token | Deny | Deny | Deny | Deny |

Rollback and retirement are alternative branches. Use independent time-controlled fixtures so expiry cannot hide an algorithm-policy error. Immediate revocation, compromise recovery and organizations that forbid overlap require different expected decisions. Unknowns must remain visible. These examples assume a planned change with explicit permission to accept both token types for a bounded period.

Run the same inputs on a verifier that has cached public keys and one starting fresh. A representative [Kubernetes issue report](https://github.com/kubernetes/kubernetes/issues/144924) and the [OpenID Foundation's interoperability guidance](https://openid.net/post-quantum-openid-connect/) show why this difference is worth investigating. Verify through local synthetic fixtures only.

**What the maintainer keeps** — a small patch, independent tests, deployment and rollback order, and a local report listing observed changes, expected changes, untested conditions and review ID. No credentials, live tokens or private key material in the output. A model may explain changes. It should have no authority to relax its own tests.

## Distribution choices

| Option | What it solves | Decision |
|---|---|---|
| CLI with structured JSON | Developers and CI can run identical checks without an agent or persistent service | Primary interface |
| [Agent Skills](https://agentskills.io/) | Gives agents the workflow and approval rules for invoking tools | Pair with CLI |
| [Codex plugin](https://developers.openai.com/plugins/build/plugins) | Packages skills and MCP connection metadata for distribution | Good packaging goal once commands stabilize |
| [MCP](https://blog.modelcontextprotocol.io/posts/2026-07-28/) | Gives compatible hosts a typed tool interface | Keep the two existing read-only operations. No deployment or write tool |
| [MCP Apps](https://apps.extensions.modelcontextprotocol.io/api/documents/overview.html) | Interactive comparison inside compatible hosts | Optional. Preserve a plain report for clients without UI support |
| [Cloudflare Code Mode](https://blog.cloudflare.com/code-mode-mcp/) | Lets an agent compose many operations using sandboxed code | Little benefit for two operations. Revisit only with a large catalog |
| [UTCP](https://github.com/universal-tool-calling-protocol) | Describes native tools that agents can call directly | Genuine alternative. Adopt only if intended clients support it and it removes measurable setup work |
| [A2A](https://a2a-protocol.org/latest/topics/a2a-and-mcp/) | Delegates tasks across independent agents | No first-release requirement |

The MCP specification evolves independently of an installed SDK. The local client test from the earlier demo does not certify new protocol revisions, remote transports or UI support.

## Decision before development

1. Ask a maintainer to describe the last signing or authentication upgrade that delayed a release. Find out whether they controlled the issuer, the verifier or both.
2. Compare three approaches on the same authorized synthetic fixture. Use existing application tests, a key-set comparison, and the proposed before/during/after decision table. The minimum useful result is a reproducible unexpected decision the simpler checks miss.
3. Keep a known-good control untouched. Require that the proposed change passes the approved cases and that the test catches a deliberately incomplete sample migration. Record false alarms, untested cases and time to first result.
4. If most developers control only the verifier, prioritize a verifier-only library migration. If the tool cannot test a real adapter without extensive setup, narrow it to an opt-in test generator. If existing checks find every issue, the proposed novelty is still unproven.

The [current prototype](../README.md) only supports the supplied campus fixture. Its signatures and loopback HTTP tests are real, while key snapshots and time are controlled. It cannot yet produce a reviewed patch for an arbitrary application. This research pass changed no implementation or installation settings.
