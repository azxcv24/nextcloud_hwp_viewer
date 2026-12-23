/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import Vue from 'vue'

import StandaloneViewer from './views/StandaloneViewer.js'

/**
 * The viewer of Nextcloud 36 shows files in custom elements. It sets the file
 * as a property and waits for a "loaded" or "errored" event.
 * See the ViewerProps and ViewerEmits types of @nextcloud/viewer 2.
 */
class HwpViewerElement extends HTMLElement {

	#file = null
	#app = null

	get file() {
		return this.#file
	}

	set file(file) {
		this.#file = file
		this.#mount()
	}

	connectedCallback() {
		// Fill the area of the viewer, whatever layout it uses around us.
		this.style.cssText = 'position: relative; display: block; width: 100%; height: 100%;'
		this.#mount()
	}

	disconnectedCallback() {
		// Also called when the element is only moved
		queueMicrotask(() => {
			if (!this.isConnected && this.#app) {
				this.#app.$destroy()
				this.#app = null
				this.replaceChildren()
			}
		})
	}

	#mount() {
		if (this.#app || !this.#file || !this.isConnected) {
			return
		}
		const file = this.#file
		const emit = (name, ...detail) => this.dispatchEvent(new CustomEvent(name, { detail }))
		const root = document.createElement('div')
		this.replaceChildren(root)
		this.#app = new Vue({
			el: root,
			render: (h) => h(StandaloneViewer, {
				props: {
					active: true,
					basename: file.basename,
					src: file.encodedSource,
					node: file,
				},
				on: {
					loaded: () => emit('loaded'),
					'update:canSwipe': (canSwipe) => emit('update:canSwipe', canSwipe),
				},
			}),
		})
	}

}

/**
 * @param {string} tagName name of the custom element
 */
export function defineViewerElement(tagName) {
	if (!window.customElements.get(tagName)) {
		window.customElements.define(tagName, HwpViewerElement)
	}
}
