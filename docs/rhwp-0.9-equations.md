<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

# rhwp 0.9 and equations

**Summary:** HWP Viewer skipped `@rhwp/core` 0.9.1 and 0.9.2 and updated from 0.8.7 to **0.9.3**.
0.9.1 and 0.9.2 draw the characters inside equations as private use area (PUA) code points of the
Hancom equation font `HyhwpEQ`. On computers without that font (almost everyone who has not
installed Hancom Office), equations turn into wrong glyphs or boxes. 0.8.7 and 0.9.3 draw the same
equations with regular Unicode characters on the canvas.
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

| | 0.8.7 | 0.9.1 and 0.9.2 | 0.9.3 |
|---|---|---|---|
| Font | `Latin Modern Math` | `HyhwpEQ` | `Latin Modern Math` |
| Characters | `x` `=` `a` `+` `1` `2` (U+0078 U+003D U+0061 U+002B U+0031 U+0032) | U+E0FC U+E047 U+E0E5 U+E048 U+E034 U+E035 | `x` `=` `a` `+` `1` `2` |
| `renderPageSvg()` contains PUA characters | no | yes | yes |
| `getNativePuaFontRequests()` | (not available) | `[]` | `[]` |

Environment: Chromium (Playwright, headless) on Linux with Noto CJK fonts installed and no Hancom
fonts, `@rhwp/core` from npm.

SVG output of 0.9.3 still contains PUA characters. This app draws and prints with the canvas, so it is
not affected.

## What changed for this app with 0.9.3

- Exponents, large braces, quotation marks and footnote numbers are placed more like in Hangul.
- The WebAssembly file grows from 11.8 MB (4.4 MB gzipped) to 30.3 MB (11.5 MB gzipped), partly for the
  PDF import added in 0.9.0, which this app does not use. It is only downloaded when the first HWP
  file is opened, and browsers cache it.
- Opening and drawing take about as long as before for short documents. The 46 page test document
  opens slower (0.7 instead of 0.2 seconds) and draws faster (32 instead of 43 ms per page).
- Cells with a hatch pattern are drawn with it. 0.8.7 ignored the pattern.

## Future updates

Dependabot opens a pull request for each new `@rhwp/core` version. The E2E tests (`tests/e2e/`) record
every character drawn on the canvas while the sample document with equations is open, and fail when a
private use character is drawn, as they do with 0.9.1 and 0.9.2. An update also needs
`npm run build && npm run notices` for the license files.
