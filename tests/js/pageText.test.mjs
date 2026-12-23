/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { DocumentText, foldText, paragraphSeparator, textRects } from '../../src/services/pageText.js'

/**
 * @param {string} text the text
 * @param {object} options other fields of the run
 * @return {object} a text run like rhwp reports it, 10 pixels per character
 */
function run(text, options = {}) {
	const w = text.length * 10
	return { text, x: 0, y: 0, w, h: 20, fontSize: 16, charX: Array.from({ length: text.length + 1 }, (_, index) => index * 10), secIdx: 0, paraIdx: 0, ...options }
}

/**
 * @param {Array<object[]>} pages text runs of each page
 * @param {Array<object[]>} controls controls of each page
 * @return {object} stands in for the HwpDocument of rhwp
 */
function fakeDocument(pages, controls = []) {
	return {
		reads: 0,
		getPageTextLayout(index) {
			this.reads++
			return JSON.stringify({ runs: pages[index] })
		},
		getPageControlLayout: (index) => JSON.stringify({ controls: controls[index] ?? [] }),
		getEquationProperties: (section, paragraph, control) => JSON.stringify({ script: `eq${control} = {a`.concat('`~ +b} over 2') }),
		getPictureProperties: (section, paragraph, control) => JSON.stringify({ description: control === 1 ? '조직도' : '그림입니다.\r\n원본 그림의 이름: a.png' }),
		getCellInfoByPath: (section, paragraph, path) => {
			const { cellIndex } = JSON.parse(path).at(-1)
			if (cellIndex > 3) {
				throw new Error('not a table')
			}
			return JSON.stringify({ row: Math.floor(cellIndex / 2), col: cellIndex % 2, rowSpan: 1, colSpan: 1 })
		},
	}
}

/**
 * @param {DocumentText} text the text of the document
 * @param {string} query what to search
 * @return {Promise<object[]>} all matches
 */
async function search(text, query) {
	const found = []
	await text.search(query, { signal: new AbortController().signal, onMatches: (matches) => found.push(...matches) })
	return found
}

test('joins the runs of a paragraph and drops empty ones', () => {
	const text = new DocumentText(fakeDocument([[run('한글 '), run('문서', { x: 30 }), run('', { paraIdx: 1 }), run('  ', { paraIdx: 2 }), run('끝', { paraIdx: 3 })]]), 1)
	assert.deepEqual(text.page(0).map((paragraph) => paragraph.text), ['한글 문서', '끝'])
	assert.equal(text.page(0)[0].runs[1].start, 3)
})

test('uses the displayed text of fields such as page numbers', () => {
	const text = new DocumentText(fakeDocument([[run(' ', { displayText: '12', displayCharX: [0, 5, 10] })]]), 1)
	assert.equal(text.page(0)[0].text, '12')
	assert.deepEqual(text.page(0)[0].runs[0].edges, [0, 5, 10])
})

test('finds text across runs, ignoring case and the kind of space', async () => {
	const document = fakeDocument([[run('ABC\u00a0'), run('def abc d', { x: 40 })], [run('xabc D')]])
	const text = new DocumentText(document, 2)
	const matches = await search(text, 'abc d')
	assert.deepEqual(matches.map(({ page, start, end }) => [page, start, end]), [[0, 0, 5], [0, 8, 13], [1, 1, 6]])
	assert.deepEqual(textRects(matches[0].paragraph, matches[0].start, matches[0].end), [
		{ x: 0, y: 0, width: 40, height: 20 },
		{ x: 40, y: 0, width: 10, height: 20 },
	])
	await search(text, 'again')
	assert.equal(document.reads, 2, 'pages are only read once')
})

test('stops searching when aborted', async () => {
	const abort = new AbortController()
	const text = new DocumentText(fakeDocument([[run('a')], [run('a')], [run('a')]]), 3)
	const readPage = text.readPage.bind(text)
	text.readPage = (index) => {
		const start = performance.now()
		while (performance.now() - start < 15);
		return readPage(index)
	}
	const found = []
	await text.search('a', { signal: abort.signal, onMatches: (matches) => { found.push(...matches); abort.abort() } })
	assert.equal(found.length, 1)
})

test('copies table rows with tabs and everything else with line breaks', () => {
	const cell = (index, text, paraIdx = 0) => run(text, { parentParaIdx: 1, paraIdx, cellPath: [{ controlIndex: 0, cellIndex: index, cellParaIndex: paraIdx }] })
	const text = new DocumentText(fakeDocument([[run('제목'), cell(0, '가'), cell(1, '나'), cell(2, '다'), cell(3, '라'), cell(3, '마', 1), run('끝', { paraIdx: 2 })]]), 1)
	assert.equal(text.allText(), '제목\n가\t나\n다\t라\n마\n끝')
	assert.equal(paragraphSeparator(null, { table: 'a', row: 0, col: 0 }), '\n')
})

test('treats text boxes as plain text', () => {
	const text = new DocumentText(fakeDocument([[run('글상자', { parentParaIdx: 0, cellPath: [{ controlIndex: 0, cellIndex: 9, cellParaIndex: 0 }] })]]), 1)
	assert.equal(text.page(0)[0].cell, null)
})

test('puts equations where they appear in the text', () => {
	const equation = (controlIdx, options) => ({ type: 'equation', controlIdx, secIdx: 0, w: 20, h: 20, ...options })
	const text = new DocumentText(fakeDocument(
		[[run('함수 '), run('의 값', { x: 60 }), run('다음 줄', { y: 30 }), run('문단', { y: 60, paraIdx: 2 })]],
		[[equation(0, { paraIdx: 0, x: 35, y: 0 }), equation(1, { paraIdx: 1, x: 0, y: 45 }), equation(2, { paraIdx: 3, x: 0, y: 90 })]],
	), 1)
	assert.deepEqual(text.page(0).map((paragraph) => paragraph.text), [
		'함수 eq0 = {a +b} over 2의 값다음 줄',
		'eq1 = {a +b} over 2',
		'문단',
		'eq2 = {a +b} over 2',
	])
})

test('keeps descriptions of pictures, but not the ones Hangul makes up', () => {
	const picture = (controlIdx) => ({ type: 'image', controlIdx, secIdx: 0, paraIdx: 0, x: 0, y: controlIdx, w: 9, h: 9 })
	const text = new DocumentText(fakeDocument([[]], [[picture(0), picture(1)]]), 1)
	assert.deepEqual(text.pictures(0), [{ description: '조직도', y: 1 }])
})

test('a page that cannot be read has no text, but does not stop the search', async () => {
	const document = fakeDocument([[], [run('찾기')]])
	const read = document.getPageTextLayout
	document.getPageTextLayout = (index) => {
		if (index === 0) {
			throw new Error('broken page')
		}
		return read.call(document, index)
	}
	const warn = console.warn
	console.warn = () => {}
	assert.equal((await search(new DocumentText(document, 2), '찾기')).length, 1)
	console.warn = warn
})

test('folding never changes the length of a text', () => {
	for (const text of ['İstanbul', 'STRASSE ẞ', '한글\t문서', '👍 ABC']) {
		assert.equal(foldText(text).length, text.length, text)
	}
})
