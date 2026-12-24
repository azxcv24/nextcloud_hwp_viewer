/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Invisible text on top of the drawn pages, which makes the text selectable.
// Everything is placed in page coordinates at 100 %, the stylesheet scales
// the layers to the current zoom.

import { paragraphSeparator, textRects } from './pageText.js'

// Any font works, each run is stretched to the width it has on the page.
const FONT_FAMILY = 'sans-serif'

let measureContext = null

/**
 * @param {string} text the text
 * @param {number} fontSize font size in pixels
 * @return {number} its width in FONT_FAMILY
 */
function measure(text, fontSize) {
	measureContext ??= document.createElement('canvas').getContext('2d')
	measureContext.font = `${fontSize}px ${FONT_FAMILY}`
	return measureContext.measureText(text).width
}

/**
 * @param {string} className CSS class
 * @param {{width: number, height: number}} page page size
 * @return {HTMLElement}
 */
function createLayer(className, page) {
	const layer = document.createElement('div')
	layer.className = `hwp-viewer__layer ${className}`
	layer.style.width = `${page.width}px`
	layer.style.height = `${page.height}px`
	return layer
}

/**
 * @param {import('./pageText.js').Run} run the run
 * @param {number} from first character
 * @param {number} to position after the last character
 * @return {HTMLElement}
 */
function createSpan(run, from, to) {
	const text = run.text.slice(from, to)
	const width = run.edges[to] - run.edges[from]
	const span = document.createElement('span')
	span.textContent = text
	span.style.left = `${run.x + run.edges[from]}px`
	span.style.top = `${run.y}px`
	span.style.fontSize = `${run.fontSize}px`
	span.style.lineHeight = `${run.height}px`
	// Clips the mark that browsers draw for a line break behind selected text.
	// Not "hidden": Firefox ends a selection at the edge of such elements.
	span.style.overflow = 'clip'
	if (text === '\t') {
		span.style.width = `${width}px`
		return span
	}
	const natural = measure(text, run.fontSize)
	if (natural > 0 && width > 0) {
		span.style.transform = `scaleX(${width / natural})`
	}
	return span
}

/**
 * @param {{width: number, height: number}} page page size
 * @param {import('./pageText.js').Paragraph[]} paragraphs text of the page
 * @return {HTMLElement}
 */
export function createTextLayer(page, paragraphs) {
	const layer = createLayer('hwp-viewer__text', page)
	// Words are often split between elements here, see accessibleText.js
	layer.setAttribute('aria-hidden', 'true')
	for (const paragraph of paragraphs) {
		const element = document.createElement('p')
		element.className = 'hwp-viewer__paragraph'
		if (paragraph.cell) {
			const { table, row, col } = paragraph.cell
			element.dataset.cell = JSON.stringify({ table, row, col })
		}
		for (const run of paragraph.runs) {
			// Tabs have no fixed width, they get an element of their own.
			let from = 0
			for (const part of run.text.split(/(\t)/)) {
				if (part !== '') {
					element.append(createSpan(run, from, from + part.length))
					from += part.length
				}
			}
		}
		layer.append(element)
	}
	// Covers the empty space of the page while selecting. Without it the
	// selection jumps to the end of the page between two lines.
	const end = document.createElement('div')
	end.className = 'hwp-viewer__text-end'
	layer.append(end)
	return layer
}

/**
 * @param {{width: number, height: number}} page page size
 * @param {Array<object>} matches search matches on this page
 * @param {object|null} current the match the user is at
 * @return {HTMLElement}
 */
export function createHighlightLayer(page, matches, current) {
	const layer = createLayer('hwp-viewer__highlights', page)
	layer.setAttribute('aria-hidden', 'true')
	for (const match of matches) {
		for (const rect of textRects(match.paragraph, match.start, match.end)) {
			const mark = document.createElement('div')
			mark.className = match === current ? 'hwp-viewer__match hwp-viewer__match--current' : 'hwp-viewer__match'
			mark.style.left = `${rect.x}px`
			mark.style.top = `${rect.y}px`
			mark.style.width = `${rect.width}px`
			mark.style.height = `${rect.height}px`
			layer.append(mark)
		}
	}
	return layer
}

/**
 * @param {{width: number, height: number}} page page size
 * @param {Array<object>} links links on the page, see links.js
 * @param {Function} openBookmark called with the name of a bookmark that was clicked
 * @return {HTMLElement}
 */
export function createLinkLayer(page, links, openBookmark) {
	const layer = createLayer('hwp-viewer__links', page)
	for (const link of links) {
		const anchor = document.createElement('a')
		anchor.setAttribute('aria-label', link.text)
		if (link.url) {
			anchor.href = link.url
			anchor.target = '_blank'
			anchor.rel = 'noopener noreferrer'
			// The text can claim to be another address
			anchor.title = link.url
		} else {
			anchor.href = '#'
			anchor.title = link.bookmark
			anchor.addEventListener('click', (event) => {
				event.preventDefault()
				openBookmark(link.bookmark)
			})
		}
		// A link can continue on the next line. The element covers all of it, so
		// that the browser scrolls to the right place when it gets the focus.
		const left = Math.min(...link.rects.map((rect) => rect.x))
		const top = Math.min(...link.rects.map((rect) => rect.y))
		anchor.style.left = `${left}px`
		anchor.style.top = `${top}px`
		anchor.style.width = `${Math.max(...link.rects.map((rect) => rect.x + rect.width)) - left}px`
		anchor.style.height = `${Math.max(...link.rects.map((rect) => rect.y + rect.height)) - top}px`
		for (const rect of link.rects) {
			const area = document.createElement('span')
			area.style.left = `${rect.x - left}px`
			area.style.top = `${rect.y - top}px`
			area.style.width = `${rect.width}px`
			area.style.height = `${rect.height}px`
			anchor.append(area)
		}
		layer.append(anchor)
	}
	return layer
}

/**
 * The selected text of the document. Browsers disagree on line breaks
 * between absolutely positioned elements, so it is put together here.
 *
 * @param {HTMLElement} root element that contains the pages
 * @param {Selection} selection the selection
 * @return {string}
 */
export function selectedText(root, selection) {
	let text = ''
	for (let index = 0; index < selection.rangeCount; index++) {
		const range = selection.getRangeAt(index)
		let previous = null
		for (const element of root.querySelectorAll('.hwp-viewer__paragraph')) {
			if (!range.intersectsNode(element)) {
				continue
			}
			const part = document.createRange()
			part.selectNodeContents(element)
			if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) {
				part.setStart(range.startContainer, range.startOffset)
			}
			if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) {
				part.setEnd(range.endContainer, range.endOffset)
			}
			const piece = part.toString()
			if (piece === '') {
				continue
			}
			const cell = element.dataset.cell ? JSON.parse(element.dataset.cell) : null
			if (previous) {
				text += paragraphSeparator(previous.cell, cell)
			}
			text += piece
			previous = { cell }
		}
	}
	return text
}
