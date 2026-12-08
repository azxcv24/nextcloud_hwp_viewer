<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- End-to-end tests in a real browser for Nextcloud 31, 32, 33, 34 and 35 and for the online demo,
  run in CI for every change: upload, MIME types, opening and navigating documents, equations,
  password-protected and damaged files, public share links and the scope of the CSP rule.
- The E2E tests fail when equations are drawn with Hancom font code points, so an rhwp update that
  still has this problem (0.9.1 and 0.9.2 do) cannot be merged unnoticed.
- Dependabot for npm, Composer and GitHub Actions updates.

- Online demo on GitHub Pages: open HWP/HWPX files in the browser without Nextcloud,
  with the same viewer component and a sample document written for the demo.

## [0.1.1] - 2026-11-24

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

[Unreleased]: https://github.com/azxcv24/nextcloud_hwp_viewer/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/azxcv24/nextcloud_hwp_viewer/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/azxcv24/nextcloud_hwp_viewer/releases/tag/v0.1.0
