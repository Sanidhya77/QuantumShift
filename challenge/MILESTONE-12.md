# Milestone 12 · The lockout story

The look of these parts changed again later that day. See [Milestone 13](MILESTONE-13.md).

Work done 23 December 2026 with Claude, not Codex · Claude Opus 5.6 · effort setting not shown to the owner

**The Home page now shows the real failure from Milestone 11, and visitors can cause it themselves on a sample app.**

![The fifth step of the story. The app remembers no key and refuses every login.](site-story.jpg)

## Why

The owner liked the finished site and asked for more animation, a stronger storyline and a link to their GitHub profile. The strongest story was already in the test results: a Python library that seems fine after the new key is added, then refuses everyone at its next restart. See [the evidence](MILESTONE-11.md#the-same-fault-in-a-real-library).

## What changed

| Part | What it does | Files |
|---|---|---|
| The story | Six steps, from "Everything works" to "Nobody can log in" to finding it first. Scrolling moves the scene. | [`site/story.mjs`](../site/story.mjs) |
| Home in story order | The lockout, why RSA has to go, the dates, how it works, who needs it, safety | [`site/index.html`](../site/index.html) |
| A lockout you can cause | "Break a sample app yourself" checks a sample that hides the fault. The visitor restarts it and every login fails. | [`src/site.mjs`](../src/site.mjs), [`keeps-old.mjs`](../examples/apps/keeps-old.mjs) |
| The key block on Check | Each real answer sends its colour through the block. The first failure cracks it. | [`site/check.mjs`](../site/check.mjs) |
| The dates | The 256 bytes of an RSA key wear away from today to after 2035 | [`site/scenes.mjs`](../site/scenes.mjs) |
| Credit | GitHub link in the footer of every screen and in the Home menu | [`site/index.html`](../site/index.html) |

## After the owner's first look

The owner sent two screenshots and called these parts too bland: the rows for the three made-up apps, and the text beside the story. They asked for motion when moving down or up. The story text was alone on an empty column for most of each step, and at a window height of 730 pixels a label also covered the clock.

| Part | Now | Files |
|---|---|---|
| Three made-up apps | Three small apps. One keeps the new key, one lets it pass, one throws its whole list away. | [`site/pictures.mjs`](../site/pictures.mjs) |
| Story text | Stays beside its scene, with a timeline and a table of what the app knows at that moment | [`site/story.mjs`](../site/story.mjs), [`site/style.css`](../site/style.css) |
| Do I need this? | A picture of who signs the logins and what you run yourself | [`site/pictures.mjs`](../site/pictures.mjs) |
| What it touches | A picture that lights up the part you are reading about | [`site/pictures.mjs`](../site/pictures.mjs) |
| Scrolling | Sections come in from the side you scroll towards. Scrolling up plays the story and the logins backwards. | [`site/motion.mjs`](../site/motion.mjs) |

The scenes share one small drawing file, [`site/iso.mjs`](../site/iso.mjs). No package was added.

## What is real and what is made up

- The failure is real. It was measured on PyJWT 2.3.0 and 2.4.0.
- The days, times and the app in the story are made up, and the page says so.
- The sample run is real: real test logins, a real restart and the app's own answers. The sample was written to have this fault.
- The worn RSA key is a picture of the policy dates. It is not a measurement of RSA's strength.

## Tests

- 101 of 101 tests passed on Linux with Node 24.24.0. The new one runs the hidden lockout, restarts the sample and expects RSA logins to go from 200 to 401.
- Six browser flows passed in Chromium. The new one scrolls the story down and back up, breaks the sample with the keyboard and finds the GitHub link on all four screens.
- In Chromium on Linux, scrolling Home down and up at 1536 by 730 pixels averaged about 17 ms for each frame. The slowest took 33 ms.
- With Reduce Motion on, each step shows one still picture. Widths of 390 and 320 pixels do not scroll sideways.

## Limits and unknowns

- These changes were not run on Windows by the tool that made them.
- The GitHub link was opened later the same day in the owner's browser, and it works.
