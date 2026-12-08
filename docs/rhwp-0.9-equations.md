<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

# Why HWP Viewer stays on rhwp 0.8.7

**Summary:** `@rhwp/core` 0.9.1 and 0.9.2 draw the characters inside equations as private use area
(PUA) code points of the Hancom equation font `HyhwpEQ`. On computers without that font
(almost everyone who has not installed Hancom Office), equations turn into wrong glyphs or
boxes. 0.8.7 draws the same equations with regular Unicode characters and looks correct.
The upstream issue is [edwardkim/rhwp#9455](https://github.com/edwardkim/rhwp/issues/9455).

![The equation x = (a + 1) / 2 drawn by rhwp 0.8.7 and 0.9.1](images/rhwp-0.9.1-equation.png)

## Minimal reproduction

No input file is needed. With the usual `measureTextWidth` setup from the rhwp README:

```js
import init, { HwpDocument } from '@rhwp/core'

await init({ module_or_path: '/rhwp_bg.wasm' })
const doc = HwpDocument.createEmpty()
doc.createBlankDocument()
doc.insertEquation(0, 0, 0, 'x = {a + 1} over 2', 1400, 0)

const canvas = document.createElement('canvas')
doc.renderPageToCanvas(0, canvas, 1)
```

Characters passed to `CanvasRenderingContext2D.fillText` (recorded by wrapping it):

| | 0.8.7 | 0.9.1 and 0.9.2 |
|---|---|---|
| Font | `Latin Modern Math` | `HyhwpEQ` |
| Characters | `x` `=` `a` `+` `1` `2` (U+0078 U+003D U+0061 U+002B U+0031 U+0032) | U+E0FC U+E047 U+E0E5 U+E048 U+E034 U+E035 |
| `renderPageSvg()` contains PUA characters | no | yes |
| `getNativePuaFontRequests()` | (not available) | `[]` |

Environment: Chromium (Playwright, headless) on Linux with Noto CJK fonts installed and no Hancom
fonts, `@rhwp/core` from npm.

Because `getNativePuaFontRequests()` returns an empty list, an embedding application cannot tell
that it should supply a font with `registerNativePuaFont()`, and the `HyhwpEQ` font itself is not
freely redistributable.

## What else was checked

- Body text and digits outside equations render the same in both versions once Korean fonts
  (Noto CJK) are installed. An earlier test without any Korean fonts showed narrow digits in 0.9.1;
  that came from the test machine, not from rhwp.
- The WebAssembly file grows from 11.8 MB (4.4 MB gzipped) to 27.9 MB (10.5 MB gzipped) in 0.9.1,
  mostly for the PDF import added in 0.9.0, which this app does not use.

## When to update

Update once rhwp falls back to Unicode glyphs when the equation font is missing, or reports the
fonts it needs, and the equations in `exam_math.hwp`-style documents look right without Hancom fonts.

This is checked automatically: Dependabot opens a pull request for each new `@rhwp/core` version, and
the E2E tests (`tests/e2e/`) record every character drawn on the canvas while the sample document with
equations is open. They fail when a private use character is drawn, as they do with 0.9.1 and 0.9.2.
