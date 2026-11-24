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

- English README, changelog, security policy and issue templates for the public repository.
- Screenshots and documentation links in the app metadata.

### Changed

- Tested on Nextcloud 35.0.3.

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

[Unreleased]: https://github.com/azxcv24/nextcloud_hwp_viewer/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/azxcv24/nextcloud_hwp_viewer/releases/tag/v0.1.0
