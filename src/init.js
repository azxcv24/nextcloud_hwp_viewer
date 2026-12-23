/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Registers the viewer in Nextcloud 36 and newer. This script is loaded on
// every page, so it stays small: the viewer itself is loaded on first use.

import { translate as t } from '@nextcloud/l10n'

import './publicPath.js'
import { HWP_MIMES, registerIconAliases } from './mimes.js'

const TAG_NAME = 'hwpviewerapp-viewer-handler'

const handler = {
	id: 'hwpviewerapp',
	displayName: t('hwpviewerapp', 'HWP Viewer'),
	tagName: TAG_NAME,
	enabled: (nodes) => nodes.length > 0 && nodes.every((node) => HWP_MIMES.includes(node.mime)),
	// Use the regular page background instead of the dark media backdrop.
	theme: 'default',
	// The file is read from its WebDAV address and decrypted there.
	supportsEndToEndEncryption: true,
	onInit: async () => {
		const { defineViewerElement } = await import(/* webpackChunkName: "element" */ './viewerElement.js')
		defineViewerElement(TAG_NAME)
	},
}

// Same as registerHandler() of @nextcloud/viewer 2 for an app that only adds a
// handler. The package itself would add the whole gallery of Nextcloud and
// about 100 translations to a script that runs on every page.
window._nc_viewer_scope ??= {}
window._nc_viewer_scope.handlers_v2 ??= { candidates: [] }
window._nc_viewer_scope.handlers_v2.handlers ??= new Map()
const { handlers } = window._nc_viewer_scope.handlers_v2
if (!handlers.has(handler.id)) {
	handlers.set(handler.id, handler)
}

registerIconAliases()
