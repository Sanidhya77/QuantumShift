# Milestone 13 · A site built from two keys

Work done 23 December 2026 with Claude, not Codex · Claude Opus 5.6 · effort setting not shown to the owner

**Home now opens inside two real test keys. Every cube is one byte, and the 256 bytes of the RSA key end up spelling 401, the answer an app gives when it refuses a login.**

![Six screens: the two keys, inside them, the 401 wall, Refused and Accepted, Check, and Switch](site-cubes.jpg)

## Why

The owner called the end of the story too generic and basic. They loved one other thing: the violet strip made of squares near the bottom. They asked for the whole site to be at that level.

## What changed

| Part | What it does | Files |
|---|---|---|
| The opening | 1,312 bytes of an ML-DSA-44 key and 256 bytes of an RSA-2048 key fly apart, pass the reader and close into a wall. The wall has 56 by 28 places, which is exactly 1,568. | [`site/film.mjs`](../site/film.mjs) |
| 3D drawing | Every cube scene now has light, soft edges and reflections. Written with the browser's own WebGL2. Without it, the scenes draw flat cubes. | [`site/gl.mjs`](../site/gl.mjs), [`site/iso.mjs`](../site/iso.mjs), [`site/blocks.mjs`](../site/blocks.mjs) |
| The end of the story | Squares fill the screen. "Refused" crumbles for the test copy and "Accepted" stands for the live app. | [`site/squares.mjs`](../site/squares.mjs) |
| Check, Fix, Switch on Home | Three full screens that slide over each other. The word "Switch" changes from RSA cream to quantum-safe violet as you scroll. | [`site/home.mjs`](../site/home.mjs), [`site/style.css`](../site/style.css) |
| Buttons, footer, headings | Buttons turn over in squares, the footer has the name in squares, headings are much larger | [`site/squares.mjs`](../site/squares.mjs), [`site/style.css`](../site/style.css) |

No package was added.

## Design references

The owner named these. They were read as reference material. No code or pictures were copied.

- **Apple design skill**, `dickwu/apple-design-skill` in the owner's GitHub stars: motion must be optional and never the only way to learn something, text needs enough contrast, and a screen needs one or two main buttons.
- **[unslop](https://github.com/heydamir/unslop)** by Damir Sokolovsky, CC BY 4.0: build the picture from the product's own material. This led to cubes that are the real key bytes. Its advice against floating cubes was not followed, for the same reason.
- **[superpowers](https://github.com/obra/superpowers)** is a way of working on code. It has no visual design advice, so it was not used.

## Tests

- 101 of 101 tests passed on Linux with Node 24.24.0.
- Seven browser flows passed in Chromium. The new one scrolls the opening down and back up, checks that its three texts never show together, that hidden buttons can't be pressed, and that the wall and the 401 have exactly the right number of cubes.
- Checked by eye at 1536 by 730, 1440 by 810, 1280 by 900, 768 by 1024, 390 by 844 and 320 by 568, and with Reduce Motion on.

## Limits and unknowns

- **Speed on a real graphics card was not measured.** The test computer has none. There, drawing in software, the opening took about 66 ms for each frame. With the graphics work left out, the page itself kept up with 60 frames each second. The opening lowers its own sharpness when frames are slow.
- Not run on Windows by the tool that made it.
- With Reduce Motion on, the 401 wall is not shown. Its text is still there.
