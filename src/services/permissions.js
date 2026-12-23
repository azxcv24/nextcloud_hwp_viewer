/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Whether the owner of a share hides or forbids downloading a file. Like the
 * PDF viewer of Nextcloud, we do not offer copying and printing then.
 *
 * This only follows the wish of the owner. It is not a protection: the browser
 * has to receive the file to show it.
 *
 * @param {object|undefined} file file info of the Viewer (up to Nextcloud 35)
 *                                or a node of @nextcloud/files (from Nextcloud 36)
 * @return {boolean}
 */
export function isDownloadHidden(file) {
	const hidden = file?.hideDownload ?? file?.attributes?.['hide-download']
	if (hidden === true || hidden === 'true' || hidden === 1) {
		return true
	}
	// Public share pages of older versions only say so in the page itself
	if (document.getElementById('hideDownload')?.value === 'true') {
		return true
	}
	let attributes = file?.shareAttributes ?? file?.attributes?.['share-attributes'] ?? []
	if (typeof attributes === 'string') {
		try {
			attributes = JSON.parse(attributes || '[]')
		} catch (error) {
			return true
		}
	}
	return Array.isArray(attributes)
		&& attributes.some(({ scope, key, value, enabled }) => scope === 'permissions' && key === 'download' && (value ?? enabled) === false)
}
