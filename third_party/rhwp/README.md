<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

# rhwp license files

`js/hwpviewerapp-rhwp_bg.wasm` and `js/hwpviewerapp-vendors-node_modules_rhwp_core_rhwp_js.js`
come unchanged from the [`@rhwp/core`](https://www.npmjs.com/package/@rhwp/core) npm package.

- `LICENSE`: the rhwp license (MIT).
- `THIRD_PARTY_LICENSES.md`: the Rust crates and other components used by rhwp. The other files and
  folders here are the license texts it refers to, for example the GUST Font License of the
  Latin Modern Math glyph outlines that rhwp draws equations with.

All of them are copied unchanged from the npm package by `npm run notices`, except for three PDF files
with the licenses of decorative fonts that neither the npm package nor this app contains.
CI checks that they belong to the installed version.
