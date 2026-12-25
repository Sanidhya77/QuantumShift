# Milestone 10 · Earliest passing time

Work done 21 December 2026 with Codex · Note written 23 December 2026 with Claude, from the commits, the saved results and the saved test logs

**The assistant now proposes the earliest second that passes, instead of a safe but later one.** For the campus example the proposal moved from 93 s to 91 s.

## What changed

| Commit | Change |
|---|---|
| `3a7fe09` | Froze six new profiles, 16 labels, the [protocol](../evaluation/assistance/PROTOCOL.md) and a copy of the earlier assistant before the change |
| `ed1c69e` | The [assistant](../src/suggest.mjs) calculates the time from the last denied fetch and retests it. The dashboard, CLI and read-only agent show the same preview |
| `74b7ada` | Compared the earlier and new assistants on 58 plans and saved the [results](assistance-results.json) |

## Results

Node 24.13.0. Three groups, kept separate because two of them reuse earlier cases.

| Group | Plans | Earlier assistant | New assistant | Extra seconds, earlier and new |
|---|---:|---|---|---:|
| Fresh | 16 | 8 edits, 7 passed | 7 edits, 7 passed | 30 and 0 |
| Timing grid | 22 | 8 edits, 8 passed | 8 edits, 8 passed | 16 and 0 |
| Q8 | 20 | 7 edits, 6 passed | 6 edits, 6 passed | 55 and 0 |

- The earlier assistant proposed two edits that still failed. The new one proposed none.
- For each distinct new proposal, the second just before it was replayed and still failed. There were 13 such checks.
- Neither assistant changed a plan that was already ready, or allowed a login it should refuse.

The saved suite log shows 57 of 57 tests passing on Windows. The suite was run again on 23 December on Linux with Node 24.24.0, and 57 of 57 passed. The campus example gave BLOCKED at 75 s with 29 of 147 histories denied, then READY at 91 s with none.

## Limits and unknowns

- Codex wrote the labels and knew the design, so this is an internal check, not independent evidence.
- The result covers one reference schedule in whole seconds. It is not a general waiting rule.
- The owner's exact request was not recorded. It is **unknown**. The model and effort were unknown too, until they were read from [Codex’s own records](codex-usage.json) on 25 December: gpt-6.3-astra, effort high.
- [The dashboard picture](dashboard.png) and Milestones 1 to 9 still show 93 s, which was the correct result at that time.
