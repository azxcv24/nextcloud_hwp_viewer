/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import HwpViewer from './HwpViewer.vue'

/**
 * The viewer with its own props. In Nextcloud 31 to 35 the Viewer app adds
 * them, this is for everywhere else: Nextcloud 36 and the online demo.
 */
export default {
	name: 'StandaloneViewer',
	extends: HwpViewer,
	props: {
		/** The file is on the screen right now */
		active: { type: Boolean, default: false },
		/** File name */
		basename: { type: String, required: true },
		/** Address to download the file from */
		src: { type: String, required: true },
		/** Node of @nextcloud/files, if there is one */
		node: { type: Object, default: null },
	},
}
