<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

<div align="center">

<img src="docs/logo.svg" width="96" alt="HWP Viewer logo">

# HWP Viewer for Nextcloud

**Open Hangul documents (`.hwp`, `.hwpx`) in Nextcloud with a single click**

[![CI](https://github.com/azxcv24/nextcloud_hwp_viewer/actions/workflows/ci.yml/badge.svg)](https://github.com/azxcv24/nextcloud_hwp_viewer/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/azxcv24/nextcloud_hwp_viewer)](https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest)
[![Nextcloud 31-35](https://img.shields.io/badge/Nextcloud-31%20~%2035-0082c9?logo=nextcloud&logoColor=white)](#compatibility)
[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue)](LICENSE)
[![REUSE](https://img.shields.io/badge/REUSE-compliant-green)](https://reuse.software)
[![Online demo](https://img.shields.io/badge/demo-online-0082c9)](https://azxcv24.github.io/nextcloud_hwp_viewer/)

[한국어](README.md) | **English**

**[▶ Try it in the online demo](https://azxcv24.github.io/nextcloud_hwp_viewer/)** — open an HWP file in your browser, nothing to install

<img src="docs/demo.gif" width="860" alt="Opening an HWP document from the file list, scrolling and zooming">

</div>

## Why?

In Korea, schools, government offices and public institutions exchange most documents as
Hangul (HWP) files, the format of Hancom Office Hangul.
Nextcloud cannot preview them, so you had to download each file and open it on a computer with Hangul installed.

With this app, clicking an HWP file in the Nextcloud file list shows the document **right in the browser**.
Rendering is done by [rhwp](https://github.com/edwardkim/rhwp), an open source HWP engine written in Rust,
running as WebAssembly. Documents are **never sent to an external service**.

## Features

| | |
|---|---|
| 📄 **One click** | Click a `.hwp` / `.hwpx` file in the Files app and it opens in the Nextcloud Viewer |
| 🧩 **Faithful rendering** | Tables, images, equations, columns, headers, footers and footnotes (as supported by rhwp) |
| 🔍 **Viewer tools** | Previous/next page, page number input, zoom, fit to width, `Ctrl` + wheel zoom |
| 🔒 **Protected documents** | Enter the password to open password-protected HWP/HWPX files |
| 🔗 **Share links** | Works for recipients of public share links (files and folders) |
| ⚡ **Lightweight** | Only the pages on screen are drawn; the renderer is downloaded once, on first use |
| 🛡️ **Secure** | The WebAssembly CSP exception is added only to pages that show the viewer |
| 🇰🇷 **Korean** | Korean translation and a document icon for HWP files in the file list |

## Screenshots

| A document with tables | File list |
|---|---|
| ![A document with tables](screenshots/viewer-tables.png) | ![HWP files in the file list](screenshots/files.png) |

## Installation

> [!IMPORTANT]
> The app folder inside Nextcloud must be named after the app id, **`hwpviewerapp`**.
> Nextcloud does not find the app in a folder named like the repository (`nextcloud_hwp_viewer`).

### From a release (recommended)

```bash
cd /var/www/nextcloud/custom_apps
curl -LO https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest/download/hwpviewerapp.tar.gz
tar -xzf hwpviewerapp.tar.gz && rm hwpviewerapp.tar.gz
chown -R www-data:www-data hwpviewerapp
sudo -u www-data php /var/www/nextcloud/occ app:enable hwpviewerapp
```

You can also enable the app from **Apps** in the Nextcloud admin interface after extracting it.

<details>
<summary>With the official <code>nextcloud</code> Docker image</summary>

```bash
curl -LO https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest/download/hwpviewerapp.tar.gz
tar -xzf hwpviewerapp.tar.gz
docker cp hwpviewerapp nextcloud:/var/www/html/custom_apps/
docker exec nextcloud chown -R www-data:www-data /var/www/html/custom_apps/hwpviewerapp
docker exec -u www-data nextcloud php occ app:enable hwpviewerapp
```

</details>

<details>
<summary>From source</summary>

Requires Node.js 22 and npm.

```bash
cd /var/www/nextcloud/custom_apps
git clone https://github.com/azxcv24/nextcloud_hwp_viewer.git hwpviewerapp
cd hwpviewerapp
npm ci && npm run build      # creates js/
sudo -u www-data php /var/www/nextcloud/occ app:enable hwpviewerapp
```

`make package` builds the installable `build/artifacts/hwpviewerapp.tar.gz`.

</details>

## Compatibility

| Nextcloud | Status |
|-----------|--------|
| 31 to 35 | ✅ Supported — E2E tests pass on 31.0.14, 32.0.15, 33.0.11, 34.0.6 and 35.0.3 |
| 36 | ⏳ Planned (not released yet; the Viewer changes how handlers are loaded) |

The [E2E tests](.github/workflows/e2e.yml) start each Nextcloud version for every commit and check in a real browser:
upload, MIME type registration, opening documents, page navigation and zoom, equations, password-protected
documents, damaged files, public share links and the scope of the CSP rule.

Any current Chrome, Edge, Firefox or Safari with WebAssembly support works.
The **Viewer** app, shipped and enabled by default in Nextcloud, is required.
This is an app for the Nextcloud web interface; the Nextcloud mobile and desktop apps open files with programs installed on the device.

> [!NOTE]
> The ONLYOFFICE integration app supports HWP/HWPX too. Which app opens the file when both are installed has not been checked.

## How it works

### Opening a file (browser)

```mermaid
sequenceDiagram
    actor U as User
    participant V as Nextcloud Viewer
    participant H as HWP Viewer (Vue component)
    participant N as Nextcloud server
    participant R as rhwp (WebAssembly)

    U->>V: Click an .hwp file
    V->>H: Show the registered HWP handler
    par In parallel
        H->>N: Download the file over WebDAV
    and
        H->>R: Load the renderer (once, then cached by the browser)
    end
    H->>R: Open the document (after the password, if any)
    R-->>H: Page count and page sizes
    loop Only visible pages, one per animation frame
        H->>R: Draw the page to a canvas
    end
```

### Server side (PHP)

```mermaid
flowchart TB
    subgraph install["Install / uninstall"]
        direction LR
        RM["RegisterMimeTypes<br/>UnregisterMimeTypes"] --> CF["config/mimetypemapping.json<br/>config/mimetypealiases.json"]
        RM --> FC[("Update the MIME type<br/>of stored files")]
    end
    subgraph page["Request for a page with the Viewer"]
        direction LR
        LV(["LoadViewer event"]) --> LL["LoadViewerListener<br/>adds the viewer script"]
        LL --> PS["ViewerPageState"]
        PS --> CL["CspListener<br/>allows wasm-unsafe-eval"]
    end
```

- **MIME types:** Nextcloud does not know the `.hwp` extension. On install the app registers `.hwp` → `application/x-hwp` and `.hwpx` → `application/hwp+zip` with a document icon. Mappings an admin already defined are kept, and uninstalling removes only what the app added. Nothing in `core/` is modified, so the code integrity check keeps passing.
- **Least privilege CSP:** running WebAssembly needs `'wasm-unsafe-eval'` in the page's Content Security Policy. It is only added to pages that actually load the viewer script (Files, share links, ...), never to other pages such as the admin settings.
- **Lazy loading:** pages only get a script of about 150 KB. The 11 MB renderer (4.4 MB gzipped) is downloaded the first time an HWP file is opened.

### Tech stack

| Area | Technology |
|------|------------|
| Rendering engine | [rhwp](https://github.com/edwardkim/rhwp) 0.8.7 (Rust → WebAssembly) |
| Frontend | Vue 2.7 (Nextcloud Viewer handler), Canvas 2D, IntersectionObserver |
| Backend | PHP 8.1+, Nextcloud App Framework (event listeners, repair steps) |
| Build | webpack 5, `@nextcloud/webpack-vue-config` |
| Quality | ESLint, Stylelint, PHP-CS-Fixer, Psalm, PHPUnit, Playwright E2E, REUSE, Dependabot |
| CI/CD | GitHub Actions (checks, build and release automation), GitHub Pages (online demo) |

## Troubleshooting

<details>
<summary>Clicking a file downloads it instead of opening it</summary>

The MIME types are not registered, usually because the `config` directory is not writable (`occ app:enable` prints a warning).
Create these two files by hand, then update the stored files.

`config/mimetypemapping.json`

```json
{
    "hwp": ["application/x-hwp"],
    "hwpx": ["application/hwp+zip"]
}
```

`config/mimetypealiases.json`

```json
{
    "application/x-hwp": "x-office/document",
    "application/hwp+zip": "x-office/document"
}
```

```bash
sudo -u www-data php occ maintenance:mimetype:update-db --repair-filecache
```

</details>

<details>
<summary>"Could not load the HWP renderer."</summary>

The cause is shown below the message.

- **The renderer file (.wasm) could not be downloaded:** the web server does not serve `.wasm` files.
  The current [Nextcloud nginx configuration](https://docs.nextcloud.com/server/latest/admin_manual/installation/nginx.html) lists `wasm` in the static files rule and in `types { application/wasm wasm; }`. Add it if you use an older configuration. Apache is handled by Nextcloud's `.htaccess`.
- **Blocked by the security policy (CSP):** if a reverse proxy sets its own CSP header, `script-src` must allow `'wasm-unsafe-eval'`.

</details>

<details>
<summary>Spacing or line breaks differ slightly from the original</summary>

Hancom fonts (such as Hamchorom Batang) are replaced by similar fonts when they are not installed on the viewing computer.
Documents look closer to the original on computers that have them.

</details>

<details>
<summary>Is my document uploaded anywhere?</summary>

No. The file only travels from your Nextcloud server to your browser, where it is parsed and drawn.
No external service or CDN is contacted.

</details>

<details>
<summary>What about share links with "Hide download"?</summary>

Viewing still works. Nextcloud hides the download button, but drawing a document in the browser needs its data
in the visitor's browser (the PDF viewer works the same way). For content that must stay protected, use access
rights instead of a public link.

</details>

## Roadmap

- [ ] Text selection and search
- [ ] Print / save as PDF
- [ ] Thumbnails in the file list (from the preview image stored in documents)
- [ ] Nextcloud 36 support (new way of loading Viewer handlers)
- [ ] rhwp 0.9 — 0.9.1 and 0.9.2 draw the characters in equations with private code points of the Hancom equation font (HyhwpEQ), so equations break on computers without it. The update follows once the upstream issue ([#9455](https://github.com/edwardkim/rhwp/issues/9455)) is solved. Dependabot opens a pull request for each new version and the E2E tests check automatically whether equations are drawn correctly. Details: [docs/rhwp-0.9-equations.md](docs/rhwp-0.9-equations.md)
- [ ] More translations

Ideas and requests are welcome in the [issues](https://github.com/azxcv24/nextcloud_hwp_viewer/issues).

## Development

```bash
npm ci
npm run watch          # rebuild js/ on changes
npm run lint           # ESLint
npm run stylelint      # Stylelint
npm run notices        # regenerate THIRD_PARTY_NOTICES.md from the build
npm run test:e2e:demo  # E2E test of the online demo (after npm run build:demo)
scripts/e2e-nextcloud.sh 35   # start Nextcloud 35 in Docker and run the E2E test (after npm run build)
npm run build:demo     # build the online demo into demo-dist/ (try it with npx serve demo-dist)

composer install       # PHP development tools
composer run cs:check  # coding style (composer run cs:fix to fix)
composer run psalm     # static analysis
composer run test:unit # PHPUnit
```

<details>
<summary>Run a test server with Docker</summary>

```bash
npm run build
docker run -d --name nc -p 8080:80 \
  -e SQLITE_DATABASE=nextcloud \
  -e NEXTCLOUD_ADMIN_USER=admin -e NEXTCLOUD_ADMIN_PASSWORD=admin-password \
  -v "$PWD":/var/www/html/custom_apps/hwpviewerapp \
  nextcloud:35-apache
# once the installation has finished (http://localhost:8080)
docker exec -u www-data nc php occ app:enable hwpviewerapp
```

</details>

### Project structure

```text
appinfo/info.xml                 App metadata, supported versions, install/uninstall steps
lib/
├── AppInfo/Application.php      Registers the event listeners
├── Listener/                    Adds the viewer script, adds the CSP rule on viewer pages only
├── MimeType/                    Registers the .hwp/.hwpx MIME types
├── Migration/                   Repair steps run on install and uninstall
└── Service/ViewerPageState.php  Per-request state (does this page have the viewer?)
src/
├── main.js                      Registers the Viewer handler
├── views/HwpViewer.vue          The viewer (page rendering, toolbar, password prompt)
└── services/                    Loading rhwp, recognising errors
l10n/                            Translations (Korean)
demo/                            Online demo (same viewer component, GitHub Pages)
tests/                           PHPUnit unit tests
scripts/third-party-notices.mjs  Generates THIRD_PARTY_NOTICES.md
third_party/rhwp/                rhwp license and list of Rust crates
```

### Releasing

1. Bump the version in `appinfo/info.xml` and `package.json`, update `CHANGELOG.md` and merge to `main`.
2. Run **Actions → Release → Run workflow** on GitHub (branch `main`), or push a tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. GitHub Actions builds `hwpviewerapp.tar.gz` and attaches it to the release.

## Contributing

- Report bugs with the bug report form in the [issues](https://github.com/azxcv24/nextcloud_hwp_viewer/issues). **Do not attach documents with personal or confidential content.**
- Problems with the layout itself (text placement, table shapes, ...) may belong to [rhwp](https://github.com/edwardkim/rhwp/issues).
- Report security issues privately as described in the [security policy](SECURITY.md).
- Pull requests are welcome. Please run the checks listed under **Development** first. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

This app is licensed under the [GNU AGPL v3.0 or later](LICENSE).
The repository follows the [REUSE](https://reuse.software) specification: the copyright and license of every file are in its header or in [`REUSE.toml`](REUSE.toml).

Third-party components shipped in the release archive:

| Component | License |
|-----------|---------|
| [rhwp](https://github.com/edwardkim/rhwp) (`@rhwp/core`, WebAssembly) | MIT — Rust crates it contains are listed in [`third_party/rhwp`](third_party/rhwp) |
| Nextcloud libraries (`@nextcloud/axios`, `l10n`, `router`, ...) | GPL-3.0-or-later |
| axios, escape-html, process, css-loader/style-loader/vue-loader runtime | MIT |
| DOMPurify | MPL-2.0 or Apache-2.0 (used under Apache-2.0) |
| Material Design Icons (`@mdi/js`) | Apache-2.0 |
| semver | ISC |

The complete list with full license texts is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
It is generated from the build and CI checks that it is up to date.
All components are under licenses that allow distribution together with AGPL-3.0 code.

## Acknowledgements

- [rhwp](https://github.com/edwardkim/rhwp) — the engine that parses and draws HWP/HWPX. This app would not exist without it.
- [Nextcloud](https://nextcloud.com) — the Viewer app and the App Framework.
- [Pictogrammers](https://pictogrammers.com) — Material Design Icons.

"한글", "한컴", "HWP" and "HWPX" are registered trademarks of Hancom Inc.
This app is an independent open source project and is not affiliated with, sponsored or endorsed by Hancom Inc.
