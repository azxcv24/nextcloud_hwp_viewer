/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Prints all pages of a document, not just what is on the screen. The pages
// are drawn as images into a hidden frame with the paper size of the document.

const CSS_DPI = 96
const PRINT_DPI = 200
// Long documents are printed a bit coarser to save memory.
const LONG_DOCUMENT_PAGES = 100
const LONG_DOCUMENT_DPI = 150

/**
 * @param {HTMLCanvasElement} canvas a drawn page
 * @return {Promise<Blob>}
 */
function toBlob(canvas) {
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not create the page image')), 'image/png')
	})
}

/**
 * @param {Array<{width: number, height: number}>} pages page sizes in CSS pixels
 * @return {{css: string, names: string[]}} page rules and the page name of each page
 */
function pageRules(pages) {
	const sizes = new Map()
	const names = pages.map((page) => {
		const size = `${page.width}px ${page.height}px`
		if (!sizes.has(size)) {
			sizes.set(size, `hwp${sizes.size}`)
		}
		return sizes.get(size)
	})
	const rules = [...sizes].map(([size, name]) => `@page ${name} { size: ${size}; margin: 0; }`)
	// For browsers without named pages: the size of the first page
	rules.unshift(`@page { size: ${pages[0].width}px ${pages[0].height}px; margin: 0; }`)
	return { css: rules.join('\n'), names }
}

/**
 * Prepares the pages and opens the print dialog of the browser.
 *
 * @param {object} options options
 * @param {Array<{index: number, width: number, height: number}>} options.pages the pages
 * @param {Function} options.renderPage draws a page: (index, canvas, scale) => void
 * @param {string} options.title title of the print job
 * @param {AbortSignal} options.signal cancels the preparation
 * @param {Function} options.onProgress called with the number of pages that are ready
 * @return {Promise<Function|null>} removes the frame again, or null when cancelled
 */
export async function printPages({ pages, renderPage, title, signal, onProgress }) {
	const dpi = pages.length > LONG_DOCUMENT_PAGES ? LONG_DOCUMENT_DPI : PRINT_DPI
	const urls = []
	const frame = document.createElement('iframe')
	const cleanUp = () => {
		frame.remove()
		urls.forEach((url) => URL.revokeObjectURL(url))
		urls.length = 0
	}

	try {
		// Not display: none, Firefox does not print those.
		frame.style.cssText = 'position: fixed; inset: 0 auto auto 0; width: 1px; height: 1px; border: 0; visibility: hidden;'
		frame.setAttribute('aria-hidden', 'true')
		frame.tabIndex = -1
		frame.className = 'hwp-viewer-print'
		document.body.append(frame)
		const target = frame.contentDocument
		const { css, names } = pageRules(pages)
		target.title = title
		const style = target.createElement('style')
		style.textContent = `${css}
			html, body { margin: 0; padding: 0; background: #fff; }
			img { display: block; break-after: page; break-inside: avoid; }
			img:last-child { break-after: auto; }`
		target.head.append(style)

		const canvas = document.createElement('canvas')
		for (const [position, page] of pages.entries()) {
			renderPage(page.index, canvas, dpi / CSS_DPI)
			const url = URL.createObjectURL(await toBlob(canvas))
			urls.push(url)
			const image = target.createElement('img')
			image.src = url
			image.style.page = names[position]
			image.style.width = `${page.width}px`
			// A fraction less than the paper, so rounding never adds an empty page
			image.style.height = `${page.height - 0.5}px`
			target.body.append(image)
			await image.decode()
			onProgress(position + 1)
			// Let the browser update the progress and handle "Cancel"
			await new Promise((resolve) => setTimeout(resolve))
			if (signal.aborted) {
				cleanUp()
				return null
			}
		}
		// Free the memory of the last page before the dialog opens
		canvas.width = 0
		canvas.height = 0

		frame.contentWindow.focus()
		frame.contentWindow.print()
		return cleanUp
	} catch (error) {
		cleanUp()
		throw error
	}
}
