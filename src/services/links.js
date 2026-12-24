/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Links in documents: to web pages, mail addresses and bookmarks.

/**
 * @typedef {object} LinkTarget
 * @property {string} [url] address to open
 * @property {string} [bookmark] name of a bookmark in the document
 */

// Documents come from anyone. Never open "javascript:", local files or programs.
const ALLOWED_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:']

/**
 * Hangul stores a link as "<address>;<kind>;0;0;", with a backslash before
 * special characters. "?<name>" of kind 0 is a bookmark in the same document.
 *
 * @param {string} command stored command of the link
 * @return {LinkTarget|null} null for targets that cannot be opened in a browser
 */
export function parseLinkCommand(command) {
	const [, escaped, kind] = command.match(/^((?:\\[\s\S]|[^\\;])*);?([^;]*)/)
	const address = escaped.replace(/\\([\s\S])/g, '$1')
	if (address.startsWith('?') && kind !== '1') {
		const bookmark = address.slice(1)
		return bookmark.trim() === '' ? null : { bookmark }
	}
	// Hangul also accepts web addresses without "http://"
	const candidate = address.trim().replace(/^www\./i, 'http://$&')
	try {
		const url = new URL(candidate)
		return ALLOWED_PROTOCOLS.includes(url.protocol) ? { url: url.href } : null
	} catch (error) {
		return null
	}
}

/**
 * @param {number} section section index
 * @param {number} paragraph index of the paragraph in the section
 * @param {Array<[number, number, number]>} path control, cell and paragraph index of each nested cell
 * @return {string} identifies a paragraph of the document
 */
function placeKey(section, paragraph, path) {
	return JSON.stringify([section, paragraph, path])
}

/**
 * @param {object} run a text run of the renderer
 * @return {string} see placeKey()
 */
export function placeOfRun(run) {
	return run.cellPath
		? placeKey(run.secIdx, run.parentParaIdx, run.cellPath.map((step) => [step.controlIndex, step.cellIndex, step.cellParaIndex]))
		: placeKey(run.secIdx, run.paraIdx, [])
}

/**
 * @param {string} text the text
 * @param {number} count number of characters
 * @return {number} the same position in UTF-16 units, as JavaScript counts
 */
function toUtf16(text, count) {
	return /[\ud800-\udfff]/.test(text) ? Array.from(text).slice(0, count).join('').length : Math.min(count, text.length)
}

export class DocumentLinks {

	/**
	 * @param {object} doc an open rhwp HwpDocument
	 */
	constructor(doc) {
		this.doc = doc
		/** @type {Map<string, Array<LinkTarget & {start: number, end: number, text: string}>>|null} */
		this.byPlace = null
		/** @type {Map<string, {place: string, page: number}>|null} */
		this.bookmarks = null
	}

	/**
	 * @return {Map<string, object[]>} links by the paragraph they are in
	 */
	read() {
		const links = new Map()
		for (const field of JSON.parse(this.doc.getFieldList())) {
			const target = field.fieldType === 'hyperlink' ? parseLinkCommand(field.command) : null
			if (!target) {
				continue
			}
			const { sectionIndex, paraIndex, path = [] } = field.location
			const place = placeKey(sectionIndex, paraIndex, path.map((step) => [step.controlIndex, step.cellIndex ?? 0, step.paraIndex]))
			if (!links.has(place)) {
				links.set(place, [])
			}
			links.get(place).push({ ...target, start: field.startCharIdx, end: field.endCharIdx, text: field.value })
		}
		return links
	}

	/**
	 * @param {import('./pageText.js').Paragraph[]} paragraphs text of a page
	 * @return {Array<LinkTarget & {text: string, rects: object[]}>} links on the page
	 */
	onPage(paragraphs) {
		if (!this.byPlace) {
			try {
				this.byPlace = this.read()
			} catch (error) {
				console.warn('[hwpviewerapp] Could not read the links of the document', error)
				this.byPlace = new Map()
			}
		}
		const found = []
		for (const paragraph of paragraphs) {
			for (const link of this.byPlace.get(paragraph.place) ?? []) {
				const rects = []
				for (const run of paragraph.runs) {
					if (run.charStart === undefined) {
						continue
					}
					const from = toUtf16(run.text, Math.max(0, link.start - run.charStart))
					const to = toUtf16(run.text, Math.max(0, link.end - run.charStart))
					if (from < to) {
						rects.push({ x: run.x + run.edges[from], y: run.y, width: run.edges[to] - run.edges[from], height: run.height })
					}
				}
				if (rects.length > 0) {
					found.push({ url: link.url, bookmark: link.bookmark, text: link.text, rects })
				}
			}
		}
		return found
	}

	/**
	 * @param {string} name name of a bookmark
	 * @return {{page: number, place: string}|null} where it is
	 */
	findBookmark(name) {
		try {
			this.bookmarks ??= new Map(JSON.parse(this.doc.getBookmarks()).map((bookmark) => [bookmark.name, bookmark.place]))
			const place = this.bookmarks.get(name)
			if (!place) {
				return null
			}
			const { page } = JSON.parse(this.doc.getPageOfPosition(place.section, place.para))
			return { page, place: placeKey(place.section, place.para, (place.cellPath ?? []).map((step) => [step.controlIndex, step.cellIndex, step.cellParaIndex])) }
		} catch (error) {
			console.warn('[hwpviewerapp] Could not find the bookmark', name, error)
			return null
		}
	}

}
