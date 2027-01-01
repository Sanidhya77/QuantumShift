# Milestone 32 · The Switch page plays itself, and the phone is tidier

1 January 2027 · Claude, not Codex · effort setting not shown to the owner · Linux, Node 24.13.0

**The Switch page now runs its "Will it hold?" test by itself when it comes into view, instead of showing three empty boxes, and the site is tidier on a phone.** On a separate branch; nothing pushed or deployed.

## Why

A review of the site found three small rough edges: the Switch page showed three blank result panels until the visitor pressed a button, the page menu wrapped onto two lines on a phone, and the Switch timeline scrolled sideways on a phone with nothing to say so.

## What changed

- [`site/trial.mjs`](../site/trial.mjs): an `IntersectionObserver` runs the plan test once, the first time the result walls scroll into view, then disconnects. The button still stops and re-runs it, and changing the two times still clears the result.
- [`site/app.mjs`](../site/app.mjs): a small helper fades any sideways-scrolling strip at whichever edge still has more to see, so it reads as swipeable. [`site/index.html`](../site/index.html) marks the page menu and the Switch timeline with `side-scroll`, and [`site/style.css`](../site/style.css) holds the fade.
- [`site/style.css`](../site/style.css): at phone width the page menu is one row you can swipe instead of wrapping onto two lines. It is scoped with `:has(.links)` so the Check/Fix/Switch steps bar still wraps and no screen runs off the side.
- The two optional browser tests ([`challenge/site.browser.mjs`](site.browser.mjs), [`challenge/hosted.browser.mjs`](hosted.browser.mjs)) let the plan test auto-run instead of clicking the button.

## Tests

206 unit tests and all 14 browser flows pass on Linux, Node 24.13.0 (`node --test test/*.test.mjs`, and `challenge/site.browser.mjs`). A phone-width check (390×844) confirms no screen runs off the side and no console errors, on Home, Check, Sample, Switch, Attack a key and Docs.

## Limits

- After the visitor changes the two times, the walls clear and wait for a button press; the auto-run is only the first time the section appears, by design.
- Not pushed, merged or deployed. The live demo is unchanged until the branch is merged and redeployed, which is the owner's call.
