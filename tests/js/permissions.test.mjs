/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { isDownloadHidden } from '../../src/services/permissions.js'

globalThis.document = { getElementById: () => null }

test('downloads are allowed by default', () => {
	for (const file of [undefined, {}, { hideDownload: false }, { hideDownload: 'false', shareAttributes: '[]' }, { attributes: {} }]) {
		assert.equal(isDownloadHidden(file), false, JSON.stringify(file))
	}
})

test('knows hidden downloads of the Viewer and of @nextcloud/files nodes', () => {
	for (const file of [
		{ hideDownload: true },
		{ hideDownload: 'true' },
		{ attributes: { 'hide-download': true } },
		{ shareAttributes: '[{"scope":"permissions","key":"download","value":false}]' },
		{ attributes: { 'share-attributes': '[{"scope":"permissions","key":"download","enabled":false}]' } },
		{ shareAttributes: 'not JSON' },
	]) {
		assert.equal(isDownloadHidden(file), true, JSON.stringify(file))
	}
})

test('ignores other share attributes', () => {
	assert.equal(isDownloadHidden({ shareAttributes: '[{"scope":"permissions","key":"download","value":true},{"scope":"x","key":"y","value":false}]' }), false)
})
