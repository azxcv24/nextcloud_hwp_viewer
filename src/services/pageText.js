/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The text of a document with its position on each page, as reported by rhwp.
// Used for selecting, copying, searching and for screen readers.

import { placeOfRun } from './links.js'

/**
 * @typedef {object} Run
 * A piece of text on one line with a single character format.
 * @property {string} text the text
 * @property {number} start position of the run in the text of its paragraph
 * @property {number} x left edge on the page, in CSS pixels at 100 %
 * @property {number} y top edge
 * @property {number} width width
 * @property {number} height height of the line
 * @property {number} fontSize font size
 * @property {number|undefined} charStart position in the paragraph as stored, in characters
 * @property {number[]} edges left edge of each character relative to x, and the right edge of the last one
 */

/**
 * @typedef {object} Picture
 * A picture the author wrote a description for.
 * @property {string} description the description
 * @property {number} y top edge on the page
 */

/**
 * @typedef {object} Paragraph
 * @property {string} text the text of all runs
 * @property {Run[]} runs the runs
 * @property {string} place identifies the paragraph in the document
 * @property {{table: string, row: number, col: number, rowSpan: number, colSpan: number}|null} cell the table cell it is in
 */

// Do not block the page for longer than this while searching.
const SEARCH_SLICE_MS = 12

/**
 * Character positions by UTF-16 index, whatever unit the renderer counts in.
 *
 * @param {string} text the text of the run
 * @param {number[]|undefined} positions positions reported by the renderer
 * @param {number} width width of the run
 * @return {number[]}
 */
function characterEdges(text, positions, width) {
	if (positions?.length === text.length + 1) {
		return positions
	}
	const characters = Array.from(text)
	if (positions?.length === characters.length + 1) {
		const edges = [positions[0]]
		characters.forEach((character, index) => {
			for (let unit = 0; unit < character.length; unit++) {
				edges.push(positions[index + 1])
			}
		})
		return edges
	}
	return Array.from({ length: text.length + 1 }, (_, index) => width * index / text.length)
}

/**
 * Equations are stored as scripts like "x = {a+1} over 2". They become part
 * of the text, so they can be read aloud, copied and found.
 *
 * @param {string} script equation script
 * @return {string}
 */
function equationText(script) {
	// ` and ~ only add space between symbols
	return script.replace(/[`~\s]+/g, ' ').trim()
}

/**
 * @param {object} item text run or control of the renderer
 * @return {string} identifies the text it belongs to: the body or a table cell
 */
function containerKey(item) {
	return `${item.secIdx}/${item.cellPath ? `${item.parentParaIdx}/${JSON.stringify(item.cellPath.map(({ controlIndex, cellIndex }) => [controlIndex, cellIndex]))}` : ''}`
}

/**
 * Puts an equation between the text runs where it appears in the document.
 *
 * @param {object[]} runs text runs in reading order, changed in place
 * @param {object} equation the equation as a text run
 */
function insertInOrder(runs, equation) {
	const container = containerKey(equation)
	let position = -1
	for (const [index, run] of runs.entries()) {
		if (containerKey(run) !== container) {
			continue
		}
		const isBefore = run.paraIdx < equation.paraIdx
			|| (run.paraIdx === equation.paraIdx && (run.y + run.h <= equation.y || (run.y < equation.y + equation.h && run.x < equation.x)))
		if (isBefore || position === -1) {
			position = isBefore ? index + 1 : index
		}
	}
	runs.splice(position === -1 ? runs.length : position, 0, equation)
}

/**
 * Same text in lower case and with ordinary spaces, keeping every position.
 *
 * @param {string} text any text
 * @return {string}
 */
export function foldText(text) {
	const spaced = text.replace(/[\u00a0\u2000-\u200a\u3000\t]/g, ' ')
	const lower = spaced.toLowerCase()
	if (lower.length === spaced.length) {
		return lower
	}
	return Array.from(spaced, (character) => {
		const folded = character.toLowerCase()
		return folded.length === character.length ? folded : character
	}).join('')
}

/**
 * The areas a part of a paragraph covers, one for each run it touches.
 *
 * @param {Paragraph} paragraph the paragraph
 * @param {number} start first character
 * @param {number} end position after the last character
 * @return {Array<{x: number, y: number, width: number, height: number}>}
 */
export function textRects(paragraph, start, end) {
	const rects = []
	for (const run of paragraph.runs) {
		const from = Math.max(start, run.start) - run.start
		const to = Math.min(end, run.start + run.text.length) - run.start
		if (from < to) {
			rects.push({
				x: run.x + run.edges[from],
				y: run.y,
				width: run.edges[to] - run.edges[from],
				height: run.height,
			})
		}
	}
	return rects
}

/**
 * How two paragraphs that follow each other are separated in copied text:
 * cells of the same table row by a tab, so tables can be pasted into a
 * spreadsheet, everything else by a line break.
 *
 * @param {Paragraph['cell']} previous cell of the first paragraph
 * @param {Paragraph['cell']} next cell of the second paragraph
 * @return {string}
 */
export function paragraphSeparator(previous, next) {
	const sameRow = previous && next && previous.table === next.table && previous.row === next.row && previous.col !== next.col
	return sameRow ? '\t' : '\n'
}

export class DocumentText {

	/**
	 * @param {object} doc an open rhwp HwpDocument
	 * @param {number} pageCount number of pages
	 */
	constructor(doc, pageCount) {
		this.doc = doc
		this.pageCount = pageCount
		/** @type {Map<number, Paragraph[]>} */
		this.cache = new Map()
		/** @type {Map<number, Picture[]>} */
		this.pictureCache = new Map()
	}

	/**
	 * @param {number} index page index, starting at 0
	 * @return {Paragraph[]}
	 */
	page(index) {
		let paragraphs = this.cache.get(index)
		if (!paragraphs) {
			try {
				paragraphs = this.readPage(index)
			} catch (error) {
				// The page can still be looked at, only without selectable text.
				console.warn('[hwpviewerapp] Could not read the text of page', index + 1, error)
				paragraphs = []
			}
			this.cache.set(index, paragraphs)
		}
		return paragraphs
	}

	/**
	 * @param {number} index page index, starting at 0
	 * @return {Picture[]} pictures with a description
	 */
	pictures(index) {
		this.page(index)
		return this.pictureCache.get(index) ?? []
	}

	/**
	 * @param {number} index page index
	 * @return {Paragraph[]}
	 */
	readPage(index) {
		const { runs } = JSON.parse(this.doc.getPageTextLayout(index))
		const { controls } = JSON.parse(this.doc.getPageControlLayout(index))
		for (const control of controls) {
			if (control.type === 'equation') {
				const text = this.readEquation(control)
				if (text) {
					insertInOrder(runs, { ...control, text, fontSize: Math.min(control.h, 16) })
				}
			}
		}
		this.pictureCache.set(index, controls
			.filter((control) => control.type === 'image')
			.map((control) => ({ description: this.readDescription(control), y: control.y }))
			.filter((picture) => picture.description))
		const paragraphs = []
		const cells = new Map()
		let current = null
		let currentKey = null
		for (const run of runs) {
			// Fields such as page numbers are shown differently than stored.
			const text = run.displayText ?? run.text
			if (!text) {
				continue
			}
			const path = run.cellPath ? JSON.stringify(run.cellPath) : ''
			const key = [run.secIdx, run.parentParaIdx, path, run.paraIdx].join('/')
			if (key !== currentKey) {
				current = { text: '', runs: [], place: placeOfRun(run), cell: path ? this.readCell(run, path, cells) : null }
				currentKey = key
				paragraphs.push(current)
			}
			current.runs.push({
				text,
				start: current.text.length,
				charStart: run.charStart,
				x: run.x,
				y: run.y,
				width: run.w,
				height: run.h,
				fontSize: Math.min(run.fontSize || run.h, run.h),
				edges: characterEdges(text, run.displayCharX ?? run.charX, run.w),
			})
			current.text += text
		}
		return paragraphs.filter((paragraph) => paragraph.text.trim() !== '')
	}

	/**
	 * @param {object} control an equation
	 * @return {string}
	 */
	readEquation(control) {
		const { secIdx, paraIdx, parentParaIdx, controlIdx, cellIdx, cellParaIdx } = control
		try {
			const properties = this.doc.getEquationProperties(secIdx, parentParaIdx ?? paraIdx, controlIdx, cellIdx ?? -1, cellParaIdx ?? -1)
			return equationText(JSON.parse(properties).script ?? '')
		} catch (error) {
			return ''
		}
	}

	/**
	 * @param {object} control a picture
	 * @return {string}
	 */
	readDescription(control) {
		const { secIdx, paraIdx, parentParaIdx, controlIdx, cellPath } = control
		try {
			const properties = cellPath
				? this.doc.getCellPicturePropertiesByPath(secIdx, parentParaIdx, JSON.stringify(cellPath), controlIdx)
				: this.doc.getPictureProperties(secIdx, paraIdx, controlIdx)
			const { description = '' } = JSON.parse(properties)
			// Hangul fills in the file name and size by itself
			return /^(그림입니다|This is a picture)/.test(description) ? '' : description.trim()
		} catch (error) {
			return ''
		}
	}

	/**
	 * @param {object} run a text run inside a table cell or text box
	 * @param {string} path its cell path as JSON
	 * @param {Map<string, object>} cells cells already looked up
	 * @return {Paragraph['cell']}
	 */
	readCell(run, path, cells) {
		const steps = run.cellPath
		const last = steps[steps.length - 1]
		const table = [run.secIdx, run.parentParaIdx, JSON.stringify(steps.slice(0, -1)), last.controlIndex].join('/')
		const key = `${table}/${last.cellIndex}`
		if (!cells.has(key)) {
			let cell = null
			try {
				cell = { table, ...JSON.parse(this.doc.getCellInfoByPath(run.secIdx, run.parentParaIdx, path)) }
			} catch (error) {
				// A text box, not a table
			}
			cells.set(key, cell)
		}
		return cells.get(key)
	}

	/**
	 * @return {string} the text of the whole document
	 */
	allText() {
		let text = ''
		let previous = null
		for (let index = 0; index < this.pageCount; index++) {
			for (const paragraph of this.page(index)) {
				if (previous) {
					text += paragraphSeparator(previous.cell, paragraph.cell)
				}
				text += paragraph.text
				previous = paragraph
			}
		}
		return text
	}

	/**
	 * Finds a text in the document, ignoring case. Works page by page and
	 * pauses in between, so the browser stays responsive on long documents.
	 *
	 * @param {string} query text to find
	 * @param {object} options options
	 * @param {AbortSignal} options.signal stops the search
	 * @param {Function} options.onMatches called with the new matches of a few pages
	 * @return {Promise<void>}
	 */
	async search(query, { signal, onMatches }) {
		const needle = foldText(query.normalize('NFC'))
		if (needle === '') {
			return
		}
		let found = []
		let sliceStart = performance.now()
		for (let page = 0; page < this.pageCount; page++) {
			for (const paragraph of this.page(page)) {
				const haystack = foldText(paragraph.text)
				let start = haystack.indexOf(needle)
				while (start !== -1) {
					found.push({ page, paragraph, start, end: start + needle.length })
					start = haystack.indexOf(needle, start + needle.length)
				}
			}
			if (performance.now() - sliceStart > SEARCH_SLICE_MS) {
				if (found.length > 0) {
					onMatches(found)
					found = []
				}
				await new Promise((resolve) => setTimeout(resolve))
				if (signal.aborted) {
					return
				}
				sliceStart = performance.now()
			}
		}
		if (found.length > 0) {
			onMatches(found)
		}
	}

}
