/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { generateFilePath } from '@nextcloud/router'

import HwpViewer from './views/HwpViewer.vue'

// Lazy loaded chunks and the WebAssembly file live next to this script,
// which may be in apps/ or custom_apps/.
// eslint-disable-next-line camelcase, no-undef
__webpack_public_path__ = generateFilePath(appName, '', 'js/')

/**
 * MIME types that open in this viewer.
 * The first two are the ones this app registers for .hwp and .hwpx
 * (see lib/MimeType/MimeTypeConfig.php), the rest are other names in use
 * that an admin may already have mapped.
 */
const HWP_MIMES = [
	'application/x-hwp',
	'application/hwp+zip',
	'application/haansofthwp',
	'application/vnd.hancom.hwp',
	'application/x-hwpx',
	'application/haansofthwpx',
	'application/vnd.hancom.hwpx',
	'application/vnd.hancom.hwpml',
]

// Show a document icon for HWP files wherever the browser picks file icons.
// The server side gets the same alias from config/mimetypealiases.json.
const mimeAliases = window.OC?.MimeTypeList?.aliases
if (mimeAliases) {
	for (const mime of HWP_MIMES) {
		if (!(mime in mimeAliases)) {
			mimeAliases[mime] = 'x-office/document'
		}
	}
}

const handler = {
	id: 'hwpviewerapp',
	mimes: HWP_MIMES,
	component: HwpViewer,
	// Use the regular page background instead of the dark media backdrop.
	theme: 'default',
}

if (window.OCA?.Viewer?.registerHandler) {
	window.OCA.Viewer.registerHandler(handler)
} else {
	// Newer Viewer versions pick up handlers queued here when they start.
	window._oca_viewer_handlers ??= new Map()
	window._oca_viewer_handlers.set(handler.id, handler)
}
