/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Smoke test of the online demo built into demo-dist/ (npm run build:demo).
// Serves it under a sub path, like GitHub Pages does.

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

import { assert, CANVAS_TEXT_RECORDER, COPY_RECORDER, drawnText, FIXTURE_PASSWORD, FIXTURES, launchBrowser, OUT_DIR, PRINT_RECORDER, runSteps, viewerSteps } from './helpers.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..', 'demo-dist')
const PREFIX = '/nextcloud_hwp_viewer/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.hwp': 'application/octet-stream' }

assert(fs.existsSync(path.join(ROOT, 'index.html')), 'demo-dist/ is missing, run `npm run build:demo` first')

const server = http.createServer((request, response) => {
	const url = new URL(request.url, 'http://localhost')
	const relative = decodeURIComponent(url.pathname.slice(PREFIX.length)) || 'index.html'
	const file = path.join(ROOT, relative)
	if (!url.pathname.startsWith(PREFIX) || !file.startsWith(ROOT) || !fs.existsSync(file)) {
		response.writeHead(404).end()
		return
	}
	response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
	fs.createReadStream(file).pipe(response)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const URL_ = `http://127.0.0.1:${server.address().port}${PREFIX}`

const browser = await launchBrowser()
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' })
await context.addInitScript(CANVAS_TEXT_RECORDER)
await context.addInitScript(COPY_RECORDER)
await context.addInitScript(PRINT_RECORDER)
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

console.info(`Testing the demo at ${URL_}`)
await runSteps([page], [
	['load the page', async () => {
		await page.goto(URL_)
		await page.locator('.demo__drop').waitFor({ timeout: 30000 })
	}],

	['open the sample document', async () => {
		await page.locator('.demo__button--secondary').click()
		await page.locator('.hwp-viewer__page canvas').first().waitFor({ timeout: 60000 })
		const indicator = (await page.locator('.hwp-viewer__page-indicator').innerText()).replace(/\s+/g, ' ')
		assert(indicator.includes('/ 3'), `page indicator is "${indicator}"`)
		await page.screenshot({ path: `${OUT_DIR}/demo.png` })
	}],

	['equations are drawn with real characters, not Hancom font code points', async () => {
		const { count, pua } = await drawnText(page)
		assert(count > 0, 'nothing was drawn with fillText')
		assert(pua.length === 0, `drew private use characters: ${pua.slice(0, 5).join(', ')} (see docs/rhwp-0.9-equations.md)`)
	}],

	...viewerSteps(page),

	['open a password protected file picked by the visitor', async () => {
		await page.locator('.demo__viewer-bar .demo__button').click()
		await page.locator('.demo__file-input').setInputFiles(path.join(FIXTURES, 'password.hwp'))
		await page.locator('.hwp-viewer__password input[type=password]').fill(FIXTURE_PASSWORD)
		await page.click('.hwp-viewer__password button[type=submit]')
		await page.locator('.hwp-viewer__page canvas').first().waitFor({ timeout: 30000 })
	}],

	['the controls fit on a phone', async () => {
		await page.setViewportSize({ width: 360, height: 700 })
		await page.locator('.hwp-viewer__button--search').click()
		for (const selector of ['.hwp-viewer__toolbar', '.hwp-viewer__search']) {
			const { scroll, client } = await page.locator(selector).evaluate((element) => ({ scroll: element.scrollWidth, client: element.clientWidth }))
			assert(scroll <= client, `${selector} is ${scroll}px wide, but there are only ${client}px`)
		}
	}],

	['two fingers zoom the document', async () => {
		if (browser.browserType().name() !== 'chromium') {
			// Only Chromium lets tests move two fingers
			return
		}
		const phone = await browser.newContext({ viewport: { width: 360, height: 700 }, hasTouch: true, isMobile: true })
		const touched = await phone.newPage()
		await touched.goto(URL_)
		await touched.locator('.demo__button--secondary').click()
		await touched.locator('.hwp-viewer__page canvas').first().waitFor({ timeout: 60000 })
		const word = touched.locator('.hwp-viewer__paragraph span', { hasText: '셀, 테두리' }).first()
		const before = await word.boundingBox()
		const session = await phone.newCDPSession(touched)
		const move = (type, distance) => session.send('Input.dispatchTouchEvent', {
			type,
			touchPoints: type === 'touchEnd' ? [] : [-distance, distance].map((offset, id) => ({ x: before.x + 4 + offset, y: before.y + 4, id })),
		})
		await move('touchStart', 30)
		for (let distance = 33; distance <= 60; distance += 3) {
			await move('touchMove', distance)
		}
		await move('touchEnd')
		await touched.waitForTimeout(300)
		const after = await word.boundingBox()
		assert(Math.abs(after.width / before.width - 2) < 0.1, `the text is ${(after.width / before.width).toFixed(2)} times as large, expected 2`)
		assert(Math.abs(after.x - before.x) < 8 && Math.abs(after.y - before.y) < 8, `the text moved from ${before.x},${before.y} to ${after.x},${after.y}`)
		await phone.close()
	}],

	['no JavaScript errors on the page', async () => {
		assert(errors.length === 0, errors.join('\n'))
	}],
])

await browser.close()
server.close()
