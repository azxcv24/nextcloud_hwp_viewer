/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// This module is loaded on demand, the first time an HWP file is opened.
import init, { HwpDocument, version } from '@rhwp/core'
import wasmUrl from '@rhwp/core/rhwp_bg.wasm'

let ready = null

/**
 * rhwp lays out text by asking the browser how wide it is.
 * It calls this global function and it has to exist before init.
 */
function installMeasureTextWidth() {
	if (typeof globalThis.measureTextWidth === 'function') {
		return
	}
	let context = null
	let lastFont = ''
	globalThis.measureTextWidth = (font, text) => {
		if (!context) {
			context = document.createElement('canvas').getContext('2d')
		}
		if (font !== lastFont) {
			context.font = font
			lastFont = font
		}
		return context.measureText(text).width
	}
}

/**
 * Initialise the WebAssembly module once.
 *
 * @return {Promise<{HwpDocument: typeof HwpDocument, version: string}>}
 */
export function loadRhwp() {
	if (!ready) {
		installMeasureTextWidth()
		ready = init({ module_or_path: wasmUrl })
			.then(() => ({ HwpDocument, version: version() }))
			.catch((error) => {
				// Allow a retry the next time a file is opened.
				ready = null
				throw error
			})
	}
	return ready
}
