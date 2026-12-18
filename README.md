# QuantumShift

A local migration audit for a sample campus login service. Review a proposed change to JWT signing, see which requests break, and export tested policy files after approval.

## Run the demo

Use Node.js 24.13.0 (tested on Windows). Its Web Crypto ML-DSA implementation is experimental. The warning on stderr is expected. On a fresh checkout use `npm ci --ignore-scripts`. Dependencies are already installed in the original workspace.

```sh
node cli.mjs inspect ML-DSA-44
node cli.mjs audit ML-DSA-44
node cli.mjs audit ML-DSA-65
node --test test/demo.test.mjs
```

The first command only reads [the policy](example/auth-policy.mjs). Each audit creates a new directory under `out/` with a Markdown review, JSON evidence and a preview diff. Add `--json` to print evidence without file writes. Exit 0 means ready for review, 2 means a required check failed and 1 indicates an execution error. The comparison intentionally includes failed direct changes.

- **44** tests a staged migration under the sample's 4,096-byte request header limit.
- **65 and 87** exercise the same policy with larger signatures. Both should block in the original fixture. The tool never chooses a different target or changes a limit to get a pass.
- **Approve a copy** only after reviewing the evidence. Run `node cli.mjs stage ML-DSA-44 --approve REVIEW_ID` using the identifier printed in your report. The CLI reruns checks and requires a matching ID. The resulting folder contains prepare, switch, rollback and retire policies. Rollback and retirement are alternative branches. The original file stays intact. The review ID detects a changed plan and is not authentication, a company approval, or a signed attestation.

## Use with an agent

The project [skill](.agents/skills/quantumshift/SKILL.md) tells Codex how to interpret the results. Example request for a new project session:

> Use $quantumshift to audit the campus API against ML-DSA-65. Show the exact diff, the first failure and what I should verify with the gateway owner. Stop before staging.

The optional MCP server uses stdio. Configure your client with executable `node` and a single argument containing the absolute path to `mcp.mjs`. Run `node mcp.mjs` directly through the client so the protocol stream stays clean. No client configuration is changed by this project. Two tools are available, `inspect_demo_policy` and `audit_demo_migration`, each accepting a `target` of ML-DSA-44, ML-DSA-65 or ML-DSA-87. They have no write or deployment tool.

## What the results mean

The engine reads one literal JavaScript configuration and generates a rule-based patch. It applies the diff in memory, parses the resulting policy as data and runs the bundled [API adapter](example/course-api.mjs) with ephemeral key pairs and synthetic claims. The [JOSE library](https://github.com/panva/jose) signs and verifies tokens. An HTTP/1.1 listener bound to 127.0.0.1 checks whether the request fits. It does not authenticate the HTTP request. JOSE decisions are tested separately.

Key distribution uses manually controlled local snapshots. Sessions are represented by bearer tokens with a virtual clock and no clock tolerance. There is no live identity provider, real JWKS cache, production gateway, compromise response, revocation service, arbitrary repo scan or autonomous deployment. The skill supplies AI assistance only when an agent invokes it. The CLI does not send code to an AI service. An agent client may process its own tool outputs.

The migration assumes an approved overlap with separate keys for each algorithm. Production use needs its own authorization policy and tests. See [RFC 9964](https://www.rfc-editor.org/rfc/rfc9964.html), [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html) and the [research review](research/full-text-review.md) for context.

## Challenge evidence

Run the tests from the root. Archive the original audit JSON with the runtime version, the proposed diff, failed controls and actual human review decision. Keep university PDFs private. The public source tree should contain original notes and links only.
