/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Registers the viewer in Nextcloud 31 to 35. See init.js for newer versions.

import './publicPath.js'
import { HWP_MIMES, registerIconAliases } from './mimes.js'
import HwpViewer from './views/HwpViewer.vue'

registerIconAliases()

window.OCA?.Viewer?.registerHandler({
	id: 'hwpviewerapp',
	mimes: HWP_MIMES,
	component: HwpViewer,
	// Use the regular page background instead of the dark media backdrop.
	theme: 'default',
})
