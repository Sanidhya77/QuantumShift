# Milestone 02 · A local dashboard for rollback reviews

19 December 2026 · Windows · Node 24.13.0 · Codex gpt-6.3-astra, effort high, [from Codex’s own records](codex-usage.json)

[Dashboard screenshot](dashboard.png) · [Launch instructions](../README.md#open-the-local-dashboard) · [Browser check](dashboard.browser.mjs)

## Work and decisions

- **a276323** — The owner asked for an engineering dashboard and supplied 22 repositories. Codex [reviewed their fit](REPOSITORIES.md), recorded the audience in [PRODUCT.md](../PRODUCT.md) and selected four opt-in development skills. No external security scanner or hosted backend runs in this dashboard.
- **c666cb1** — Codex built a loopback server, configuration editor, import, paired results, history, export and API tests. This version passed 16 tests. The owner rejected the visual design. The always-visible form took a substantial part of the first screen and gave the proposed correction less prominence.
- **4d2622a** — Codex moved the settings into a drawer, paired the verdict with restored login counts and showed the proposed rollback beside the submitted result. [Elastic Security](https://www.elastic.co/docs/solutions/security/dashboards/detection-response-dashboard) informed the move from a count to filtered records. [Grafana state timelines](https://grafana.com/docs/grafana/latest/visualizations/panels-visualizations/visualizations/state-timeline/) informed the aligned rows. The same fetch and delay stay selected across plans. The chart uses observed restored outcomes. The table also covers negative controls, policy and transport failures.
- The first mobile capture hid the failure interval beyond the right edge. At narrow widths, group titles now sit above the rows and the timeline fits the screen. A dark theme capture caught a background transition that briefly reduced contrast. Codex removed that transition and checked both themes again. Vertical keyboard movement now follows fetch time across rows of different lengths.
- Impeccable flagged possible missing dialog padding. The drawer and modal use full-width dividers and apply padding to their header, body and action sections. Codex inspected the drawer and left that structure intact. The design has no formal accessibility certification.
- The app serves the Latin variable weight file from [DM Sans via Fontsource](https://www.npmjs.com/package/@fontsource-variable/dm-sans/v/5.3.1) locally. The [SIL Open Font License](../dashboard/DM-Sans-LICENSE.txt) accompanies the font. No external font request is needed.

## Observations

| Run | Observed in this fixture |
|---|---|
| Campus at 75 s | 118 accepted and 29 denied restored logins across 147 histories. The review had 600 checks and zero unexpected grants. The selected fetch at 50 s with no delay gave HTTP 401. |
| Same requirements at 93 s | The retest passed 600 checks. The paired fetch gave HTTP 204. Loading this proposal and submitting it as a new run produced a ready verdict. |
| Imported plan at 90 s | Blocked. The failing history first fetched at 58 s with a 3 s delay. |
| Header limit changed to 512 bytes | The browser displayed HTTP 431. |
| Refresh cooldown omitted after restoring other defaults | Incomplete. No timing correction was presented. |

The clock, key delivery delays and intermediary behavior are modeled. The signatures, JOSE decisions and local HTTP exchanges are real. The percentage describes the chosen synthetic histories. It cannot predict the share of production accounts affected. The suggested time is a bounded candidate for the selected model. It has no deployment authority.

## Verification

- `npm test` passed 17 of 17 tests. The dashboard tests cover custom requirements, incomplete evidence, request boundaries and locally served assets. `node --test test/demo.test.mjs` separately passed the five original tests included in that suite.
- `node cli.mjs audit ML-DSA-44` returned REVIEW with exit 0. `node cli.mjs audit ML-DSA-65` returned BLOCKED with exit 2 and HTTP 431 on the new candidate request. These are separate CLI audits.
- Browser checks ran locally with Chrome and Chromium headless shell. The saved script covers widths 320, 390, 768, 1024 and 1440, navigation, keyboard selection, filtered checks, pagination, paired retest, history, imports, export, dark mode and the cases above. No browser console errors were recorded in the final run. Chrome viewport emulation does not establish compatibility with physical phones or other browser engines.

To repeat the optional browser check after installing normal project dependencies, use a local Chrome installation and install Playwright Core into the ignored test directory. This keeps it out of runtime dependencies and the project lockfile.

```sh
npm install --prefix tmp/dashboard-browser --ignore-scripts --no-save --no-package-lock playwright-core@1.57.0
node challenge/dashboard.browser.mjs
```

The script starts and stops its own loopback listener. It can use a compatible Chromium executable via `QS_CHROME`. Captures remain under `tmp/dashboard-browser`. Only the selected synthetic overview screenshot is included here.

The server accepts one verification at a time. History resets on reload and the canned example is cached for the life of the server. The editor has a fixed version 1 schema. Production identity providers, deployment, hosted CI results and public challenge submission remain outside this milestone.
