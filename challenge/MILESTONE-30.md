# Milestone 30 · Version 0.2.0

1 January 2027 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.13.0

**Version 0.2.0 holds the forged logins, the key attack, the 27-library attack test, the Docs page and the new NIST dates. The owner approved the release.**

## What changed

- The version is 0.2.0 in `package.json`, `package-lock.json` and [`mcp.mjs`](../mcp.mjs). The [changelog](../CHANGELOG.md) has its date before the release. Version 0.1.0 went out while its changelog still said "Unreleased".
- The [evidence pack](EVIDENCE-PACK.md) now names who built Milestones 25 to 30. All of them are Claude's work, not Codex's.
- [`hosting/build.mjs`](../hosting/build.mjs) stopped after each upload, because the Netlify tool leaves three files of its own in the staging folder. The build now accepts those three. Any other unknown file still stops it, and a test covers both.
- The README said that the hosted demo sends you to the local edition to attack a key. It now says that the demo attacks two sample keys.

## Tests

206 unit tests, 14 browser checks of the local site and the hosted browser check pass on Linux, Node 24.13.0.

## Limits

- The scanner in the [GitHub Actions example](../examples/github-actions/quantumshift.yml) stays pinned to its tested commit. The scan has not changed since.
