/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The content of a page for screen readers, as real paragraphs and tables.

/**
 * @param {string} text the text
 * @return {HTMLElement}
 */
function createParagraph(text) {
	const element = document.createElement('p')
	element.textContent = text
	return element
}

/**
 * @param {import('./pageText.js').Paragraph[]} paragraphs all paragraphs of a table
 * @return {HTMLElement[]}
 */
function createTable(paragraphs) {
	const rows = new Map()
	for (const { cell, text } of paragraphs) {
		if (!rows.has(cell.row)) {
			rows.set(cell.row, new Map())
		}
		const columns = rows.get(cell.row)
		if (!columns.has(cell.col)) {
			const element = document.createElement('td')
			element.rowSpan = cell.rowSpan ?? 1
			element.colSpan = cell.colSpan ?? 1
			columns.set(cell.col, element)
		}
		columns.get(cell.col).append(createParagraph(text))
	}
	const cells = [...rows.values()].flatMap((columns) => [...columns.values()])
	if (cells.length === 1) {
		// Just a frame around some text
		return [...cells[0].children]
	}
	const byPosition = (a, b) => a[0] - b[0]
	const table = document.createElement('table')
	for (const [, columns] of [...rows].sort(byPosition)) {
		const row = table.insertRow()
		row.append(...[...columns].sort(byPosition).map(([, element]) => element))
	}
	return [table]
}

/**
 * @param {import('./pageText.js').Paragraph[]} paragraphs text of the page
 * @param {import('./pageText.js').Picture[]} pictures pictures with a description
 * @return {HTMLElement}
 */
export function createAccessibleText(paragraphs, pictures) {
	const root = document.createElement('div')
	root.className = 'hwp-viewer__accessible'
	const remaining = [...pictures].sort((a, b) => a.y - b.y)
	for (let index = 0; index < paragraphs.length;) {
		const { cell, runs, text } = paragraphs[index]
		while (remaining.length > 0 && remaining[0].y <= runs[0].y) {
			root.append(createPicture(remaining.shift()))
		}
		if (!cell) {
			root.append(createParagraph(text))
			index++
			continue
		}
		const end = paragraphs.findIndex((paragraph, position) => position > index && paragraph.cell?.table !== cell.table)
		const table = paragraphs.slice(index, end === -1 ? undefined : end)
		root.append(...createTable(table))
		index += table.length
	}
	root.append(...remaining.map(createPicture))
	return root
}

/**
 * @param {import('./pageText.js').Picture} picture the picture
 * @return {HTMLElement}
 */
function createPicture(picture) {
	const element = document.createElement('div')
	element.setAttribute('role', 'img')
	element.setAttribute('aria-label', picture.description)
	return element
}
