<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

# HWP Viewer for Nextcloud

[![CI](https://github.com/azxcv24/nextcloud_hwp_viewer/actions/workflows/ci.yml/badge.svg)](https://github.com/azxcv24/nextcloud_hwp_viewer/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/azxcv24/nextcloud_hwp_viewer)](https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest)
[![Nextcloud 31-35](https://img.shields.io/badge/Nextcloud-31%20~%2035-0082c9)](https://nextcloud.com)
[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue)](LICENSE)

[한국어](README.md) | **English**

A Nextcloud app that opens Hangul (Hancom Office Hangul) documents, `.hwp` and `.hwpx`, right in the Files app.
Documents are rendered with [rhwp](https://github.com/edwardkim/rhwp) (Rust + WebAssembly) **inside the browser**, so they are never sent to an external service.

![An HWP document opened in Nextcloud](screenshots/viewer.png)

## Features

- Click a `.hwp` / `.hwpx` file in the Files app to open it in the Nextcloud Viewer
- Tables, images, equations, columns, headers and footers (as supported by rhwp)
- Page navigation (previous/next, page number input), zoom, fit to width, `Ctrl` + wheel zoom
- Password-protected documents: enter the password to open them
- Works on public share links (files and folders)
- Only the pages on screen are drawn, so long documents stay fast
- Korean translation
- Document icon for HWP files in the file list

![A document with tables](screenshots/viewer-tables.png)

## Requirements

- Nextcloud **31 to 35** (tested on 31.0.14, 35.0.2 and 35.0.3)
- The **Viewer** app (shipped and enabled by default)
- A browser with WebAssembly support (current Chrome, Edge, Firefox or Safari)

## Installation

> The app folder inside Nextcloud must be named after the app id, **`hwpviewerapp`**.
> Nextcloud does not find the app in a folder named like the repository (`nextcloud_hwp_viewer`).

### From a release (recommended)

```bash
curl -LO https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest/download/hwpviewerapp.tar.gz
tar -xzf hwpviewerapp.tar.gz -C /var/www/nextcloud/custom_apps/
chown -R www-data:www-data /var/www/nextcloud/custom_apps/hwpviewerapp
sudo -u www-data php occ app:enable hwpviewerapp
```

You can also enable the app from **Apps** in the Nextcloud admin interface after extracting it.

With the official `nextcloud` Docker image:

```bash
docker cp hwpviewerapp nextcloud:/var/www/html/custom_apps/
docker exec nextcloud chown -R www-data:www-data /var/www/html/custom_apps/hwpviewerapp
docker exec -u www-data nextcloud php occ app:enable hwpviewerapp
```

### From source

Requires Node.js 22 and npm.

```bash
cd /var/www/nextcloud/custom_apps
git clone https://github.com/azxcv24/nextcloud_hwp_viewer.git hwpviewerapp
cd hwpviewerapp
npm ci
npm run build          # creates js/
sudo -u www-data php occ app:enable hwpviewerapp
```

`make appstore` builds the installable `build/artifacts/hwpviewerapp.tar.gz`.

## How it works

| Part | What it does |
|------|--------------|
| `lib/Listener/LoadViewerListener.php` | Adds the app script to every page that loads the Viewer (Files, share links, ...) |
| `src/main.js` | Registers a Viewer handler for the HWP MIME types |
| `src/views/HwpViewer.vue` | Downloads the file over WebDAV and draws each page to a `<canvas>` with rhwp |
| `lib/Listener/CspListener.php` | Adds the CSP rule `'wasm-unsafe-eval'` needed for WebAssembly, **only on pages with the viewer** |
| `lib/MimeType/*`, `lib/Migration/*` | Registers the `.hwp` / `.hwpx` MIME types on install and removes them on uninstall |

The WebAssembly renderer (`js/hwpviewerapp-rhwp_bg.wasm`, about 12 MB, 4.4 MB gzipped) is only downloaded when an HWP file is opened for the first time.
Regular pages only load a small script of about 150 KB.

### MIME types

Nextcloud does not know the `.hwp` extension, so on install the app:

1. adds to `config/mimetypemapping.json` (entries an admin already defined are kept):

   ```json
   {
       "hwp": ["application/x-hwp"],
       "hwpx": ["application/hwp+zip"]
   }
   ```

2. adds a document icon alias to `config/mimetypealiases.json`:

   ```json
   {
       "application/x-hwp": "x-office/document",
       "application/hwp+zip": "x-office/document"
   }
   ```

3. updates the MIME type of `.hwp` / `.hwpx` files that are already stored.

`occ app:remove hwpviewerapp` removes only the entries this app added and resets existing files to `application/octet-stream`.
Nothing in `core/` is modified, so the code integrity check keeps passing.

## Troubleshooting

**Clicking a file downloads it instead of opening it.**
The MIME types are not registered, usually because the `config` directory is not writable (`occ app:enable` prints a warning).
Create the two JSON files above by hand, then update the existing files:

```bash
sudo -u www-data php occ maintenance:mimetype:update-db --repair-filecache
```

**"Could not load the HWP renderer."**
Most often the web server does not serve `.wasm` files. Check the browser's network tab for a 404/403 on `hwpviewerapp-rhwp_bg.wasm`.

- Nginx: the current [Nextcloud configuration](https://docs.nextcloud.com/server/latest/admin_manual/installation/nginx.html) lists `wasm` in the static files rule and in `types { application/wasm wasm; }`. Add it if you use an older configuration.
- Apache: handled by Nextcloud's `.htaccess`.
- If a reverse proxy sets its own Content Security Policy, `script-src` must allow `'wasm-unsafe-eval'`.

**Spacing or line breaks differ slightly from the original.**
Hancom fonts (such as Hamchorom Batang) are replaced by similar fonts when they are not installed on the viewing computer.

## Limitations

- View only: no editing or saving.
- No text selection, search or printing yet.
- Rendering quality and supported formats (HWP 5.0, HWPX, some HWP 3.0, HWPML) depend on rhwp. DRM-protected documents cannot be opened.
- Nextcloud 36 changes how the Viewer loads handlers and is not supported yet.

## Development

```bash
npm ci
npm run watch          # rebuild js/ on changes
npm run lint           # ESLint
npm run stylelint      # Stylelint

composer install       # PHP development tools
composer run cs:check  # coding style (composer run cs:fix to fix)
composer run psalm     # static analysis
composer run test:unit # PHPUnit
```

Run a test server with Docker:

```bash
npm run build
docker run -d --name nc -p 8080:80 \
  -e SQLITE_DATABASE=nextcloud \
  -e NEXTCLOUD_ADMIN_USER=admin -e NEXTCLOUD_ADMIN_PASSWORD=admin-password \
  -v "$PWD":/var/www/html/custom_apps/hwpviewerapp \
  nextcloud:35-apache
# once the installation has finished
docker exec -u www-data nc php occ app:enable hwpviewerapp
```

### Releasing

1. Bump the version in `appinfo/info.xml` and `package.json`, update `CHANGELOG.md` and merge to `main`.
2. Start the release:
   - **Actions → Release → Run workflow** on GitHub (branch `main`). It creates a tag such as `v0.1.0` from the version in `info.xml`.
   - or push the tag yourself: `git tag v0.1.0 && git push origin v0.1.0`
3. GitHub Actions builds `hwpviewerapp.tar.gz` and attaches it to the release.

## Bug reports and contributing

- Report bugs and ideas in the [issues](https://github.com/azxcv24/nextcloud_hwp_viewer/issues).
  For rendering problems, include your Nextcloud version, browser and a screenshot.
  **Do not upload documents that contain personal or confidential information.**
- Problems with the layout itself (text placement, table shapes, ...) may belong to [rhwp](https://github.com/edwardkim/rhwp/issues).
- Report security issues privately as described in the [security policy](SECURITY.md).
- Changes are listed in [CHANGELOG.md](CHANGELOG.md).
- Pull requests are welcome. Please run the checks listed under **Development** first.

## License

- This app: [AGPL-3.0-or-later](LICENSE)
- Bundled [rhwp](https://github.com/edwardkim/rhwp) (`@rhwp/core`): MIT License, Copyright (c) 2025-2026 Edward Kim.
  The release archive ships its text as `js/rhwp.LICENSE.txt`. Licenses of the Rust crates compiled into rhwp are listed in its
  [THIRD_PARTY_LICENSES.md](https://github.com/edwardkim/rhwp/blob/main/THIRD_PARTY_LICENSES.md).

"한글", "한컴", "HWP" and "HWPX" are registered trademarks of Hancom Inc.
This app is an independent open source project and is not affiliated with, sponsored or endorsed by Hancom Inc.
