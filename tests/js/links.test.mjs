/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { DocumentLinks, parseLinkCommand, placeOfRun } from '../../src/services/links.js'

test('reads the addresses Hangul stores', () => {
	assert.deepEqual(parseLinkCommand('https\\://example.com/a\\;b?x=1&y=2;1;0;0;'), { url: 'https://example.com/a;b?x=1&y=2' })
	assert.deepEqual(parseLinkCommand('mailto:someone@example.com;2;0;0'), { url: 'mailto:someone@example.com' })
	assert.deepEqual(parseLinkCommand('www.example.com;1;0;0;'), { url: 'http://www.example.com/' })
	assert.deepEqual(parseLinkCommand('https\\://한글.kr'), { url: 'https://xn--bj0bj06e.kr/' })
	assert.deepEqual(parseLinkCommand('?책갈피\\;하나;0;0;0;'), { bookmark: '책갈피;하나' })
})

test('ignores everything a browser should not open', () => {
	for (const command of [
		'javascript\\:alert(1);1;0;0;',
		' JaVaScRiPt\\:alert(1);1;0;0;',
		'java\\\nscript\\:alert(1);1;0;0;',
		'data\\:text/html,<script>alert(1)</script>;1;0;0;',
		'vbscript\\:x;1;0;0;',
		'file\\:///c\\:/windows/system32/calc.exe;1;0;0;',
		'C\\:\\\\Users\\\\a.hwp;1;0;0;',
		'other.hwp;1;0;0;',
		'?;0;0;0;',
		'?not-a-bookmark;1;0;0;',
		'',
		';',
		'\\',
	]) {
		assert.equal(parseLinkCommand(command), null, command)
	}
})

/**
 * @param {object[]} fields fields of the document
 * @return {DocumentLinks}
 */
function linksOf(fields) {
	return new DocumentLinks({
		getFieldList: () => JSON.stringify(fields),
		getBookmarks: () => JSON.stringify([{ name: '끝', place: { section: 0, para: 9, cellPath: [] } }]),
		getPageOfPosition: () => JSON.stringify({ ok: true, page: 4 }),
	})
}

const run = (text, charStart, x) => ({ text, charStart, x, y: 5, height: 20, edges: Array.from({ length: text.length + 1 }, (_, index) => index * 10) })

test('finds the area of a link, also over several runs and in table cells', () => {
	const cellRun = { secIdx: 0, paraIdx: 1, parentParaIdx: 7, cellPath: [{ controlIndex: 0, cellIndex: 2, cellParaIndex: 1 }] }
	const links = linksOf([
		{ fieldType: 'hyperlink', command: 'https\\://a.kr;1;0;0;', value: '나다라', startCharIdx: 1, endCharIdx: 4, location: { sectionIndex: 0, paraIndex: 3 } },
		{ fieldType: 'hyperlink', command: 'https\\://b.kr;1;0;0;', value: '칸', startCharIdx: 0, endCharIdx: 1, location: { sectionIndex: 0, paraIndex: 7, path: [{ type: 'cell', controlIndex: 0, cellIndex: 2, paraIndex: 1 }] } },
		{ fieldType: 'clickhere', command: 'https\\://c.kr;1;0;0;', value: 'x', startCharIdx: 0, endCharIdx: 1, location: { sectionIndex: 0, paraIndex: 3 } },
	])
	const found = links.onPage([
		{ place: placeOfRun({ secIdx: 0, paraIdx: 3 }), runs: [run('가나다', 0, 0), run('라마', 3, 30)] },
		{ place: placeOfRun(cellRun), runs: [run('칸', 0, 100)] },
		{ place: placeOfRun({ secIdx: 0, paraIdx: 4 }), runs: [run('가나다', 0, 0)] },
	])
	assert.deepEqual(found.map(({ url, rects }) => [url, rects.map((rect) => [rect.x, rect.width])]), [
		['https://a.kr/', [[10, 20], [30, 10]]],
		['https://b.kr/', [[100, 10]]],
	])
})

test('counts characters, not UTF-16 units', () => {
	const links = linksOf([{ fieldType: 'hyperlink', command: 'https\\://a.kr;1;0;0;', value: '나', startCharIdx: 2, endCharIdx: 3, location: { sectionIndex: 0, paraIndex: 0 } }])
	const [{ rects: [rect] }] = links.onPage([{ place: placeOfRun({ secIdx: 0, paraIdx: 0 }), runs: [run('👍가나', 0, 0)] }])
	assert.equal(rect.x, 30)
})

test('finds bookmarks', () => {
	assert.deepEqual(linksOf([]).findBookmark('끝'), { page: 4, place: placeOfRun({ secIdx: 0, paraIdx: 9 }) })
	assert.equal(linksOf([]).findBookmark('없음'), null)
})
