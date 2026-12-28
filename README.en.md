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

<img src="docs/demo.gif" width="860" alt="Opening an HWP document from the file list, selecting text and searching for a word">

</div>

## Why?

In Korea, schools, government offices and public institutions exchange most documents as
Hangul (HWP) files, the format of Hancom Office Hangul.
Nextcloud cannot preview them, so you had to download each file and open it on a computer with Hangul installed.

With this app, clicking an HWP file in the Nextcloud file list shows the document **right in the browser**.
Rendering is done by [rhwp](https://github.com/edwardkim/rhwp), an open source HWP engine written in Rust,
running as WebAssembly. Documents are **never sent to an external service**.

## How was it made?

This app was made by **vibe coding**: a human decided what to build, and the code, tests and documentation were written in conversation with an AI.

To not just take its word for it, every change is [tested automatically](#compatibility) in real Nextcloud 31 to 35 servers and three browser engines, and only versions that pass are released.
Something may still have been missed, so please try the app on a test server first if yours is important, and report problems in the [issues](https://github.com/azxcv24/nextcloud_hwp_viewer/issues).

## Features

| | |
|---|---|
| 📄 **One click** | Click a `.hwp` / `.hwpx` file (or `.hwt`, `.hml`) in the Files app and it opens in the Nextcloud Viewer |
| 🧩 **Faithful rendering** | Tables, images, equations, columns, headers, footers and footnotes (as supported by rhwp) |
| 🔍 **Viewer tools** | Previous/next page, page number input, zoom, fit to width, zoom with `Ctrl` + wheel or two fingers |
| ✂️ **Select and copy** | Select text with the mouse, paste tables cell by cell into a spreadsheet, copy the whole document with `Ctrl` + `A` |
| 🔎 **Search** | `Ctrl` + `F` finds text everywhere, including tables and equations, and highlights every match |
| 🌐 **Links** | Web and mail addresses open in a new tab, bookmark links scroll in the document |
| 🖨️ **Print** | Prints all pages in the paper size of the document, or saves them as PDF from the print dialog |
| 🖼️ **Thumbnails** | The file list shows the picture of the first page that Hangul stores in the document (not for protected documents) |
| ♿ **Accessible** | Screen readers get paragraphs, tables, equations and picture descriptions; navigation, zoom, search and printing work with the keyboard |
| 🔒 **Protected documents** | Enter the password to open password-protected HWP/HWPX files |
| 🔗 **Share links** | Works for recipients of public share links (files and folders) |
| ⚡ **Lightweight** | Only the pages on screen are drawn; the renderer is downloaded once, on first use |
| 🛡️ **Secure** | The WebAssembly CSP exception is added only to pages that show the viewer |
| 🇰🇷 **Translations** | Korean, English, Japanese, Chinese (simplified), German, French, Spanish |

## Installation

> [!IMPORTANT]
> The app folder inside Nextcloud must be named after the app id, **`hwpviewerapp`**.
> Nextcloud does not find the app in a folder named like the repository (`nextcloud_hwp_viewer`).

### 1. Add the app files

Get `hwpviewerapp.tar.gz` from the [release page](https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest) and extract it in the apps folder of your Nextcloud server.

```bash
cd /var/www/nextcloud/custom_apps      # or /var/www/nextcloud/apps, if this folder does not exist
curl -LO https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest/download/hwpviewerapp.tar.gz
tar -xzf hwpviewerapp.tar.gz && rm hwpviewerapp.tar.gz
chown -R www-data:www-data hwpviewerapp
```

### 2. Enable the app

Log in as an admin, open your profile menu at the top right → **Apps** → **Disabled apps**, and click **Enable** next to **HWP Viewer**.

![The Enable button next to HWP Viewer in the app management](screenshots/install.png)

Or enable it on the command line:

```bash
sudo -u www-data php /var/www/nextcloud/occ app:enable hwpviewerapp
```

That is all. There is nothing to configure, and HWP files that were already stored open as well.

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

### Updating

Replace the app folder with the new version and run `occ upgrade`.

```bash
cd /var/www/nextcloud/custom_apps
curl -LO https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest/download/hwpviewerapp.tar.gz
rm -rf hwpviewerapp && tar -xzf hwpviewerapp.tar.gz && rm hwpviewerapp.tar.gz
chown -R www-data:www-data hwpviewerapp
sudo -u www-data php /var/www/nextcloud/occ upgrade
```

### Removing

```bash
sudo -u www-data php /var/www/nextcloud/occ app:remove hwpviewerapp
```

This removes the app folder and the file types the app registered. Your documents stay.

## Usage

### Opening documents

Click a Hangul document in the file list. The thumbnail shows its first page. Protected documents open after you enter the password.

![HWP files with thumbnails in the file list](screenshots/files.png)

### Toolbar

![The toolbar with numbers](docs/images/toolbar.png)

| Number | What it does | Keyboard and mouse |
|:---:|---|---|
| 1, 3 | Previous and next page | Scrolling works too |
| 2 | Go to a page | Type the page number and press `Enter` |
| 4, 5 | Zoom out and in | `-`, `+`, `Ctrl` + wheel, two fingers. `0` returns to 100% |
| 6 | Fit to width | |
| 7 | Search in the document | `Ctrl` + `F`. `Enter` next match, `Shift` + `Enter` previous match, `Esc` closes the search |
| 8 | Print | `Ctrl` + `P`. The print dialog can also save a PDF |

Select text with the mouse and copy it with `Ctrl` + `C`. On macOS, use `Cmd` instead of `Ctrl` for the shortcuts, and pinch on the trackpad to zoom.

### Searching

Matches are marked in yellow, the current one in orange.

![Matches highlighted in a document with tables](screenshots/search.png)

### Share links and phones

People who receive a public share link can read the document in their browser, without an account or Hangul. This works on phones, too.

<img src="screenshots/phone.png" width="300" alt="An HWP document from a share link on a phone">

## Compatibility

| Nextcloud | Status |
|-----------|--------|
| 31 to 35 | ✅ Supported — E2E tests pass on 31.0.14, 32.0.15, 33.0.12, 34.0.7 and 35.0.4 |
| 36 | 🧪 Ready — E2E tests pass on the development version of 2026-12-23. It will be added to the supported versions after its release |

The [E2E tests](.github/workflows/e2e.yml) start each Nextcloud version for every commit and check in a real browser:
upload, MIME type registration, thumbnails, opening documents, page navigation and zoom, equations, selecting and
copying text, search, links, printing, content for screen readers, password-protected and damaged files, public share links
and the scope of the CSP rule. The next version of Nextcloud is checked [every week](.github/workflows/nextcloud-next.yml).

Current versions of Chrome, Edge, Firefox and Safari are supported. The online demo, which uses the same viewer,
is tested automatically in Chromium, Firefox and WebKit (the engine of Safari).
The **Viewer** app, shipped and enabled by default in Nextcloud, is required.
This is an app for the Nextcloud web interface; the Nextcloud mobile and desktop apps open files with programs installed on the device.

> [!NOTE]
> The ONLYOFFICE integration app supports HWP/HWPX too, and both can be installed together (checked with ONLYOFFICE 10.2.1).
> Clicking a file opens it in this app, and **Open in ONLYOFFICE** in the file menu opens it there. If an admin
> enables `hwp` and `hwpx` as default formats in the ONLYOFFICE settings, it is the other way round: ONLYOFFICE opens
> the file, and **View** in the file menu opens it in this app.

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
        R-->>H: Text and its position (for selection, search and screen readers)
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
    subgraph preview["Thumbnails in the file list"]
        direction LR
        PP["HwpPreviewProvider"] --> PR["PreviewImageReader<br/>picture stored in the document"]
    end
```

- **MIME types:** Nextcloud does not know the `.hwp` extension. On install the app registers `.hwp` → `application/x-hwp` and `.hwpx` → `application/hwp+zip` with a document icon. Mappings an admin already defined are kept, and uninstalling removes only what the app added. Nothing in `core/` is modified, so the code integrity check keeps passing.
- **Least privilege CSP:** running WebAssembly needs `'wasm-unsafe-eval'` in the page's Content Security Policy. It is only added to pages that actually load the viewer script (Files, share links, ...), never to other pages such as the admin settings.
- **Lazy loading:** pages only get a script of about 200 KB. The 30 MB renderer (11.5 MB gzipped) is downloaded the first time an HWP file is opened and cached by the browser after that.
- **Thumbnails:** nothing is rendered on the server. The app only takes out the picture that Hangul stored in the document, which needs no additional software and a few milliseconds per file.
- **Long documents:** only visible pages are drawn, and pages that scrolled away free their memory. Measured with a 550 page document: about 4 seconds to open, 0.2 seconds to jump to any page, 60 MB of memory for the renderer.

### Tech stack

| Area | Technology |
|------|------------|
| Rendering engine | [rhwp](https://github.com/edwardkim/rhwp) 0.9.3 (Rust → WebAssembly) |
| Frontend | Vue 2.7 (Nextcloud Viewer handler), Canvas 2D, IntersectionObserver |
| Backend | PHP 8.1+, Nextcloud App Framework (event listeners, preview provider, repair steps) |
| Build | webpack 5, `@nextcloud/webpack-vue-config` |
| Quality | ESLint, Stylelint, PHP-CS-Fixer, Psalm, PHPUnit, Node test runner, Playwright E2E, REUSE, Dependabot |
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
    "hwpx": ["application/hwp+zip"],
    "hwt": ["application/x-hwp"],
    "hml": ["application/vnd.hancom.hwpml"]
}
```

`config/mimetypealiases.json`

```json
{
    "application/x-hwp": "x-office/document",
    "application/hwp+zip": "x-office/document",
    "application/vnd.hancom.hwpml": "x-office/document"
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

Viewing and searching still work, printing and copying text are turned off (like in the PDF viewer of Nextcloud). Nextcloud hides the download button, but drawing a document in the browser needs its data
in the visitor's browser (the PDF viewer works the same way). For content that must stay protected, use access
rights instead of a public link.

</details>

<details>
<summary>The file list shows an icon instead of a thumbnail</summary>

The document contains no picture of its first page. Hangul stores one in most documents, other programs may leave it
out or save an empty one. Password-protected documents only get an icon on purpose, so their content is not revealed.

</details>

## Roadmap

- [x] Text selection and search
- [x] Print / save as PDF
- [x] Thumbnails in the file list
- [x] rhwp 0.9 — skipped 0.9.1 and 0.9.2, which break equations, and updated to 0.9.3. Details: [docs/rhwp-0.9-equations.md](docs/rhwp-0.9-equations.md)
- [ ] Official support for Nextcloud 36 (the code is ready, to be checked after its release)
- [x] More translations (please tell us about awkward wording)

Ideas and requests are welcome in the [issues](https://github.com/azxcv24/nextcloud_hwp_viewer/issues).

## Development

```bash
npm ci
npm run watch          # rebuild js/ on changes
npm run lint           # ESLint
npm run stylelint      # Stylelint
npm run test:unit      # JavaScript unit tests
npm run l10n           # write l10n/*.js after changing l10n/*.json
npm run notices        # regenerate THIRD_PARTY_NOTICES.md and third_party/ from the build
npm run test:e2e:demo  # E2E test of the online demo (after npm run build:demo)
scripts/e2e-nextcloud.sh 35   # start Nextcloud 35 in Docker and run the E2E test (after npm run build)
scripts/e2e-nextcloud.sh master   # E2E test with the development version of Nextcloud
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
├── AppInfo/Application.php      Registers the event listeners and the preview provider
├── Listener/                    Adds the viewer script, adds the CSP rule on viewer pages only
├── MimeType/                    Registers the .hwp/.hwpx MIME types
├── Migration/                   Repair steps run on install and uninstall
├── Preview/                     Thumbnails: reads the picture in HWP (compound file) and HWPX (ZIP)
└── Service/ViewerPageState.php  Per-request state (does this page have the viewer?)
src/
├── main.js                      Registers the Viewer handler (Nextcloud 31 to 35)
├── init.js, viewerElement.js    Registers the Viewer handler (Nextcloud 36 and newer)
├── views/HwpViewer.vue          The viewer (page rendering, toolbar, password prompt)
└── services/                    Loading rhwp, text positions and search, text layer, printing, errors
l10n/                            Translations (.json is the source)
demo/                            Online demo (same viewer component, GitHub Pages)
tests/                           PHPUnit and JavaScript unit tests, E2E tests in a browser
scripts/                         License notices, E2E test server
third_party/rhwp/                Licenses of rhwp and what it contains
```

### Releasing

1. Bump the version in `appinfo/info.xml` and `package.json`, update `CHANGELOG.md` and merge to `main`.
2. Once the CI and E2E tests have passed, GitHub Actions builds `hwpviewerapp.tar.gz` and publishes the release with the changes from `CHANGELOG.md`.

To release without waiting for the tests, run **Actions → Release → Run workflow** on GitHub (branch `main`).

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
| [rhwp](https://github.com/edwardkim/rhwp) (`@rhwp/core`, WebAssembly) | MIT — the Rust crates and equation glyph outlines (GUST Font License) it contains are listed in [`third_party/rhwp`](third_party/rhwp) |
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
