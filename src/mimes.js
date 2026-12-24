/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * MIME types that open in this viewer.
 * The first three are the ones this app registers for .hwp, .hwt, .hwpx and
 * .hml (see lib/MimeType/MimeTypeConfig.php), the rest are other names in use
 * that an admin may already have mapped.
 */
export const HWP_MIMES = [
	'application/x-hwp',
	'application/hwp+zip',
	'application/vnd.hancom.hwpml',
	'application/haansofthwp',
	'application/vnd.hancom.hwp',
	'application/x-hwpx',
	'application/haansofthwpx',
	'application/vnd.hancom.hwpx',
]

/**
 * Show a document icon for HWP files wherever the browser picks file icons.
 * The server side gets the same alias from config/mimetypealiases.json.
 */
export function registerIconAliases() {
	const aliases = window.OC?.MimeTypeList?.aliases
	if (!aliases) {
		return
	}
	for (const mime of HWP_MIMES) {
		if (!(mime in aliases)) {
			aliases[mime] = 'x-office/document'
		}
	}
}
