<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-12-23

### Added

- Select text in documents and copy it. Copied tables can be pasted cell by cell into a spreadsheet,
  and `Ctrl` + `A` copies the whole document.
- Search in the document with `Ctrl` + `F`: finds text in the body, tables, headers, footers and
  equations, highlights every match and stays responsive on documents with hundreds of pages.
- Links in documents work: web and mail addresses open in a new tab, bookmark links scroll in the document.
  Other targets, such as scripts, programs and local files, are never opened.
- Zoom with two fingers on phones and tablets.
- Open `.hml` (the XML format of Hangul) and `.hwt` (templates) files.
- Print all pages in the paper size of the document, or save them as PDF from the print dialog.
- Thumbnails in the file list, made from the picture of the first page that Hangul stores in
  documents. Password-protected documents keep their icon.
- Content for screen readers: paragraphs, tables, equations and the picture descriptions of the author.
- Ready for Nextcloud 36: registers a handler for its new viewer. Tested with the development
  version, which CI now checks every week. Nextcloud 36 is added to `info.xml` after its release.
- Share links that hide the download no longer offer printing and copying, like the PDF viewer.
- A clear message when the owner of a shared file does not allow downloading it.
- Online demo on GitHub Pages: open HWP/HWPX files in the browser without Nextcloud,
  with the same viewer component and a sample document written for the demo.
- End-to-end tests in a real browser for Nextcloud 31 to 35 and for the online demo, which is also
  tested in Firefox and WebKit. They fail when an rhwp update draws equations with Hancom font code points.
- Translations: Japanese, Chinese (simplified), German, French and Spanish.
- Unit tests for the text, search and link code, for the translations, and for reading damaged documents on the server.
- Dependabot for npm, Composer and GitHub Actions updates.

### Changed

- Updated rhwp from 0.8.7 to 0.9.3, which places exponents, braces, quotation marks and footnote
  numbers more like Hangul. The renderer grew to 30 MB (11.5 MB compressed); browsers cache it.
  See [docs/rhwp-0.9-equations.md](docs/rhwp-0.9-equations.md) for why 0.9.1 and 0.9.2 were skipped.
- `third_party/rhwp/` now contains the license texts of everything in the renderer and is checked in CI.

### Fixed

- `Ctrl` + mouse wheel did not zoom while the pointer was over the document.
- Zooming keeps the place under the pointer instead of jumping to another part of the document.

### Security

- Updated the bundled axios (1.23.0), DOMPurify (3.5.2) and semver (7.8.6), which fixes published
  vulnerabilities in the versions used before.

## 0.1.1 - 2026-11-24 (not released separately, part of 0.2.0)

No changes to the viewer itself. This release completes the license information
of the release archive and prepares the repository for the public.

### Added

- `THIRD_PARTY_NOTICES.md` with every npm package bundled into `js/` and its license text,
  generated from the build by `npm run notices` and checked in CI.
- The rhwp license and its list of Rust crates in `third_party/rhwp/`.
- README in Korean and English with a demo, architecture diagrams and a roadmap.
- Changelog, security policy, issue templates and REUSE compliance check in CI.

### Changed

- Tested on Nextcloud 35.0.3.
- Stayed on rhwp 0.8.7: rhwp 0.9.1 draws the characters in equations with private code points
  of the Hancom equation font, which breaks equations on computers without Hancom fonts.
  See [docs/rhwp-0.9-equations.md](docs/rhwp-0.9-equations.md).

## [0.1.0] - 2026-10-27

First release.

### Added

- Open `.hwp` and `.hwpx` files from the Files app in the Nextcloud Viewer.
- Rendering in the browser with [rhwp](https://github.com/edwardkim/rhwp) 0.8.7 (Rust + WebAssembly).
  Documents are not sent to any external service.
- Page navigation, page number input, zoom in/out, fit to width and `Ctrl` + wheel zoom.
- Password prompt for protected documents.
- Works on public share links (files and folders).
- Registers the `.hwp` / `.hwpx` MIME types and a document icon on install and removes them on uninstall.
- Adds the `'wasm-unsafe-eval'` CSP rule only on pages that load the viewer.
- Korean translation.
- Supports Nextcloud 31 to 35.

[Unreleased]: https://github.com/azxcv24/nextcloud_hwp_viewer/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/azxcv24/nextcloud_hwp_viewer/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/azxcv24/nextcloud_hwp_viewer/releases/tag/v0.1.0
