/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import * as playwright from 'playwright'

export const OUT_DIR = process.env.E2E_OUT ?? 'e2e-results'
export const FIXTURES = path.resolve(import.meta.dirname, 'fixtures')
export const SAMPLE = path.resolve(import.meta.dirname, '..', '..', 'demo', 'sample', 'sample.hwp')
// Password of fixtures/password.hwp
export const FIXTURE_PASSWORD = 'hwpviewer'

fs.mkdirSync(OUT_DIR, { recursive: true })

/**
 * Starts the browser named by E2E_BROWSER (chromium, firefox or webkit).
 * E2E_EXECUTABLE uses an installed browser instead of the one of Playwright.
 *
 * @return {Promise<import('playwright').Browser>}
 */
export async function launchBrowser() {
	const name = process.env.E2E_BROWSER ?? 'chromium'
	return playwright[name].launch({ executablePath: process.env.E2E_EXECUTABLE })
}

/**
 * Records what the page draws with CanvasRenderingContext2D.fillText, so a
 * test can tell whether equations are drawn with real characters or with
 * private use area code points that need the Hancom equation font
 * (see docs/rhwp-0.9-equations.md).
 */
export const CANVAS_TEXT_RECORDER = `
	window.__drawnText = []
	const fillText = CanvasRenderingContext2D.prototype.fillText
	CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
		window.__drawnText.push(String(text))
		return fillText.call(this, text, ...rest)
	}
`

/**
 * @param {import('playwright').Page} page the page
 * @return {Promise<{count: number, pua: string[]}>} drawn texts and those with PUA characters
 */
export async function drawnText(page) {
	return page.evaluate(() => {
		const all = window.__drawnText ?? []
		const pua = all.filter((text) => /[-]/.test(text))
			.map((text) => [...text].map((char) => 'U+' + char.codePointAt(0).toString(16).toUpperCase()).join(' '))
		return { count: all.length, pua }
	})
}

/**
 * Replaces the print dialog, in the page and in the frame that is printed.
 * window.__printed tells what would have been printed.
 */
export const PRINT_RECORDER = `
	window.print = () => {
		const images = [...document.images]
		window.top.__printed = {
			framed: window !== window.top,
			title: document.title,
			pages: images.length,
			drawn: images.every((image) => image.naturalWidth > 1000),
		}
	}
`

/**
 * Keeps the text that is copied, because only Chromium lets tests read the
 * clipboard.
 */
export const COPY_RECORDER = `
	const setData = DataTransfer.prototype.setData
	DataTransfer.prototype.setData = function (type, text) {
		window.__copied = text
		return setData.call(this, type, text)
	}
`

/**
 * @param {import('playwright').Page} page the page
 * @return {Promise<string>} the text the viewer copied
 */
export async function copiedText(page) {
	await page.evaluate(() => { window.__copied = '' })
	await page.keyboard.press('Control+c')
	return page.evaluate(() => window.__copied)
}

/**
 * Selects text in the document with the mouse, like a user does.
 *
 * @param {import('playwright').Page} page the page
 * @param {string} from text at the start of the selection
 * @param {string} to text at the end of the selection
 */
export async function dragSelect(page, from, to) {
	const span = (text) => page.locator('.hwp-viewer__paragraph span', { hasText: text }).first()
	await span(to).scrollIntoViewIfNeeded()
	const start = await span(from).boundingBox()
	const end = await span(to).boundingBox()
	await page.mouse.move(start.x + 1, start.y + start.height / 2)
	await page.mouse.down()
	await page.mouse.move(end.x + end.width - 1, end.y + end.height / 2, { steps: 8 })
	await page.mouse.up()
}

/**
 * Steps for text, search and print. They need the sample document open in
 * the viewer, at its first page.
 *
 * @param {import('playwright').Page} page the page
 * @return {Array<[string, Function]>}
 */
export function viewerSteps(page) {
	const searchInput = page.locator('.hwp-viewer__search-input')
	const searchCount = page.locator('.hwp-viewer__search-count')
	return [
		['select text with the mouse and copy it', async () => {
			await dragSelect(page, '1. ', '대해')
			const text = await copiedText(page)
			assert(text === '1. 이 문서에 대해', `copied ${JSON.stringify(text)}`)
		}],

		['"select all" copies the whole document, tables with tabs', async () => {
			await page.locator('.hwp-viewer__scroller').focus()
			await page.keyboard.press('Control+a')
			const text = await copiedText(page)
			assert(text.startsWith('HWP Viewer 데모 문서\n'), `starts with ${JSON.stringify(text.slice(0, 40))}`)
			assert(text.includes('기능\t설명\t상태\n표\t셀, 테두리, 배경색\t지원\n'), 'table cells are not separated by tabs')
			assert(text.includes('6. 오픈소스'), 'the last page is missing')
		}],

		['screen readers get the text of each page', async () => {
			const tree = await page.locator('.hwp-viewer__page').first().ariaSnapshot()
			assert(/group "(Page 1|1쪽)"/.test(tree), `no page label in ${tree.slice(0, 200)}`)
			assert(/paragraph: HWP Viewer 데모 문서\n/.test(tree), 'the text is not exposed')
			assert(/row "표 셀, 테두리, 배경색 지원"/.test(tree), 'the table is not exposed as a table')
			assert(tree.includes('x = {-b +- sqrt {b^2 - 4ac}} over {2a}'), 'equations are not exposed')
		}],

		['search with Ctrl+F finds text on other pages', async () => {
			await page.keyboard.press('Control+f')
			await searchInput.fill('프로젝트')
			await page.waitForFunction(() => /^1 \/ \d+$/.test(document.querySelector('.hwp-viewer__search-count')?.textContent.trim()), null, { timeout: 15000 })
			await page.waitForFunction(() => document.querySelector('.hwp-viewer__page-input')?.value === '3', null, { timeout: 10000 })
			const mark = await page.locator('.hwp-viewer__match--current').boundingBox()
			const viewport = await page.locator('.hwp-viewer__scroller').boundingBox()
			assert(mark && mark.y > viewport.y && mark.y < viewport.y + viewport.height, 'the match is not in view')
			// Editing the text must not switch to the next file of the folder
			await page.keyboard.press('ArrowRight')
			await page.keyboard.press('ArrowLeft')
			await page.keyboard.press('Enter')
			assert((await searchCount.innerText()).startsWith('2 / '), `after Enter: ${await searchCount.innerText()}`)
			await page.keyboard.press('Shift+Enter')
			assert((await searchCount.innerText()).startsWith('1 / '), `after Shift+Enter: ${await searchCount.innerText()}`)
		}],

		['a search without results says so, Escape only closes the search', async () => {
			await searchInput.fill('이런 말은 없습니다')
			await page.waitForFunction(() => /No results|결과 없음/.test(document.querySelector('.hwp-viewer__search-count')?.textContent), null, { timeout: 15000 })
			await page.keyboard.press('Escape')
			await searchInput.waitFor({ state: 'detached', timeout: 5000 })
			assert(await page.locator('.hwp-viewer__toolbar').count() === 1, 'the viewer was closed too')
		}],

		['Ctrl and the mouse wheel zoom the document at the pointer', async () => {
			const label = page.locator('.hwp-viewer__zoom-label')
			const word = page.locator('.hwp-viewer__match, .hwp-viewer__page[data-page="2"] .hwp-viewer__paragraph span').first()
			const before = await word.boundingBox()
			const zoom = await label.innerText()
			await page.mouse.move(before.x + 2, before.y + 2)
			await page.keyboard.down('Control')
			await page.mouse.wheel(0, -100)
			await page.keyboard.up('Control')
			await page.waitForFunction((zoom) => document.querySelector('.hwp-viewer__zoom-label').textContent.trim() !== zoom, zoom, { timeout: 5000 })
			await page.waitForTimeout(100)
			const after = await word.boundingBox()
			assert(after.width > before.width, 'the text did not get larger')
			// Horizontally the page stays centered as long as it fits
			assert(Math.abs(after.y - before.y) < 3, `the text moved from ${before.y} to ${after.y}`)
			await page.locator('.hwp-viewer__scroller').focus()
			await page.keyboard.press('0')
		}],

		['links open in a new tab, bookmarks scroll in the document', async () => {
			const link = page.locator('.hwp-viewer__page[data-page="2"] .hwp-viewer__links a').first()
			assert(await link.getAttribute('href') === 'https://github.com/azxcv24/nextcloud_hwp_viewer', `the link goes to ${await link.getAttribute('href')}`)
			assert(await link.getAttribute('rel') === 'noopener noreferrer' && await link.getAttribute('target') === '_blank', 'the link does not open separately')
			await page.locator('.hwp-viewer__page-input').fill('2')
			await page.keyboard.press('Enter')
			await page.locator('.hwp-viewer__page[data-page="1"] .hwp-viewer__links span').first().click()
			await page.waitForFunction(() => document.querySelector('.hwp-viewer__page-input')?.value === '3', null, { timeout: 5000 })
		}],

		['print all pages of the document', async () => {
			await page.keyboard.press('Control+p')
			await page.waitForFunction(() => window.__printed, null, { timeout: 30000 })
			const printed = await page.evaluate(() => window.__printed)
			assert(printed.framed && printed.pages === 3 && printed.drawn, `printed ${JSON.stringify(printed)}`)
		}],
	]
}

/**
 * Runs the named steps in order and reports each one.
 *
 * @param {import('playwright').Page[]} pages pages to screenshot when a step fails
 * @param {Array<[string, Function]>} steps name and function of each step
 */
export async function runSteps(pages, steps) {
	let failed = 0
	for (const [name, step] of steps) {
		try {
			await step()
			console.info(`  ✔ ${name}`)
		} catch (error) {
			failed++
			console.error(`  ✘ ${name}\n    ${String(error?.message ?? error).split('\n').join('\n    ')}`)
			const file = name.replace(/[^\w-]+/g, '_').slice(0, 60)
			for (const [index, page] of pages.entries()) {
				await page.screenshot({ path: path.join(OUT_DIR, `${file}-${index}.png`) }).catch(() => {})
			}
		}
	}
	if (failed > 0) {
		console.error(`\n${failed} of ${steps.length} steps failed. Screenshots are in ${OUT_DIR}/`)
		process.exitCode = 1
	} else {
		console.info(`\nAll ${steps.length} steps passed.`)
	}
}

/**
 * @param {boolean} condition the condition
 * @param {string} message message when it is false
 */
export function assert(condition, message) {
	if (!condition) {
		throw new Error(message)
	}
}
