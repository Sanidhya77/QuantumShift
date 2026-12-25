# QuantumShift development guide

This repository demonstrates a local JWT migration audit. Use Node 24.13 and the lockfile. Run `node --test test/demo.test.mjs` after changing the engine, adapter, skill integration or MCP tools. Run `node cli.mjs audit ML-DSA-44` for a reviewable sample and `node cli.mjs audit ML-DSA-65` for the expected HTTP block.

Run `node --test test/check-*.test.mjs test/site*.test.mjs` after changing `src/check`, `src/site.mjs`, `site` or the sample apps. `challenge/site.browser.mjs` tests the pages in a real browser. `site/libraries.mjs` shows `research/libraries/results.json`, so never edit that file by hand. The same goes for `research/libraries/releases.json`. Run `node --test test/scan.test.mjs` after changing `src/scan` or `site/packages.mjs`.

Keep tests on synthetic credentials and disposable loopback listeners. Never put secrets, signed tokens, private keys or university PDFs into commits. Keep the candidate checks distinct from deliberately failing comparisons. Retain the read-only MCP boundary and obtain explicit approval of the exact review before generating staged copies outside a test fixture. No deployment is part of the demo.

Document measured results separately from assumptions about caches, time and user policy. Record actual Codex use in the challenge evidence, without reconstructing unknown model settings. After Codex work, run `node challenge/codex-usage.mjs > challenge/codex-usage.json`. It reads the model and effort of each request from Codex's own session files and copies no text.

Keep a local Git history of coherent changes. Use the email address in this repository's Git settings, which is a GitHub no-reply address. Do not add AI tool names as authors, co-author lines or session links to commits. The milestone notes say which tool did the work. Update challenge/EVIDENCE.md or its linked milestone log with the actual work, significant corrections, test results and limitations. Keep incomplete work and unsuccessful experiments visible. Run npm test for changes to the rollback workflow. Review the file list before committing and keep local reports and private research inputs out of history.
