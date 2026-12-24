/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// End-to-end test against a running Nextcloud with the app enabled.
//
//   NC_URL=http://localhost:8080 NC_USER=admin NC_PASSWORD=... node tests/e2e/nextcloud.mjs
//
// See .github/workflows/e2e.yml for how the server is started.

import fs from 'node:fs'
import process from 'node:process'

import { assert, CANVAS_TEXT_RECORDER, COPY_RECORDER, drawnText, FIXTURE_PASSWORD, FIXTURES, launchBrowser, OUT_DIR, PRINT_RECORDER, runSteps, SAMPLE, viewerSteps } from './helpers.mjs'

const BASE = (process.env.NC_URL ?? 'http://localhost:8080').replace(/\/$/, '')
const USER = process.env.NC_USER ?? 'admin'
const PASSWORD = process.env.NC_PASSWORD
assert(PASSWORD, 'Set NC_PASSWORD')

const FOLDER = 'HWP Viewer E2E'
const AUTH = 'Basic ' + Buffer.from(`${USER}:${PASSWORD}`).toString('base64')
const DAV = `${BASE}/remote.php/dav/files/${encodeURIComponent(USER)}/${encodeURIComponent(FOLDER)}`

/**
 * @param {string} method HTTP method
 * @param {string} url WebDAV URL
 * @param {*} body request body
 * @param {object} headers extra headers
 * @return {Promise<Response>}
 */
async function dav(method, url, body, headers = {}) {
	const response = await fetch(url, { method, body, headers: { Authorization: AUTH, ...headers } })
	if (!response.ok && response.status !== 405) {
		throw new Error(`${method} ${url} answered ${response.status}`)
	}
	return response
}

/**
 * @param {string} name file name in the test folder
 * @return {Promise<string|undefined>} the MIME type Nextcloud stores for it
 */
async function contentType(name) {
	const response = await dav('PROPFIND', `${DAV}/${encodeURIComponent(name)}`, '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getcontenttype/></d:prop></d:propfind>', { Depth: '0' })
	return (await response.text()).match(/<d:getcontenttype>([^<]*)</)?.[1]
}

/**
 * @return {Promise<number>} major version of the server
 */
async function majorVersion() {
	return parseInt((await (await fetch(`${BASE}/status.php`)).json()).version, 10)
}

const browser = await launchBrowser()
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' })
await context.addInitScript(CANVAS_TEXT_RECORDER)
await context.addInitScript(COPY_RECORDER)
await context.addInitScript(PRINT_RECORDER)
const page = await context.newPage()
const anonymous = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const publicPage = await anonymous.newPage()

const errors = []
page.on('pageerror', (error) => errors.push(error.message))

const row = (name) => page.locator(`[data-cy-files-list-row-name="${name}"] .files-list__row-name`).first()

/**
 * Opens a file of the test folder in the Viewer.
 *
 * @param {string} name file name
 */
async function openFile(name) {
	await page.goto(`${BASE}/apps/files/files?dir=/${encodeURIComponent(FOLDER)}`)
	await row(name).click({ timeout: 60000 })
	await page.locator('.hwp-viewer').waitFor({ timeout: 30000 })
}

/**
 * Closes the Viewer.
 */
async function closeViewer() {
	await page.keyboard.press('Escape')
	await page.locator('.hwp-viewer').first().waitFor({ state: 'detached', timeout: 15000 })
}

/**
 * @param {string} name file name in the test folder
 * @return {Promise<Response>} the thumbnail Nextcloud makes for the file list
 */
async function thumbnail(name) {
	const query = new URLSearchParams({ file: `/${FOLDER}/${name}`, x: '256', y: '256', a: '1' })
	return fetch(`${BASE}/index.php/core/preview.png?${query}`, { headers: { Authorization: AUTH } })
}

/**
 * @param {string} path path of the file or folder
 * @param {object} options more parameters for the share
 * @return {Promise<string>} address of a new public share link
 */
async function createShareLink(path, options = {}) {
	const response = await fetch(`${BASE}/ocs/v2.php/apps/files_sharing/api/v1/shares?format=json`, {
		method: 'POST',
		headers: { Authorization: AUTH, 'OCS-APIRequest': 'true', 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({ path, shareType: '3', permissions: '1', ...options }),
	})
	const data = (await response.json())?.ocs?.data
	assert(data?.url, `could not create a share link (${response.status})`)
	if (options.hideDownload) {
		const update = await fetch(`${BASE}/ocs/v2.php/apps/files_sharing/api/v1/shares/${data.id}?format=json`, {
			method: 'PUT',
			headers: { Authorization: AUTH, 'OCS-APIRequest': 'true', 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({ hideDownload: 'true' }),
		})
		assert(update.ok, `could not hide the download (${update.status})`)
	}
	return data.url
}

console.info(`Testing ${BASE}`)
await runSteps([page, publicPage], [
	['upload test documents over WebDAV', async () => {
		await dav('MKCOL', DAV)
		await dav('PUT', `${DAV}/sample.hwp`, fs.readFileSync(SAMPLE))
		await dav('PUT', `${DAV}/sample.hwpx`, fs.readFileSync(`${FIXTURES}/sample.hwpx`))
		await dav('PUT', `${DAV}/sample.hml`, fs.readFileSync(`${FIXTURES}/sample.hml`))
		await dav('PUT', `${DAV}/template.hwt`, fs.readFileSync(SAMPLE))
		await dav('PUT', `${DAV}/password.hwp`, fs.readFileSync(`${FIXTURES}/password.hwp`))
		await dav('PUT', `${DAV}/broken.hwp`, 'this is not an HWP document')
	}],

	['files get the MIME types registered by the app', async () => {
		for (const [name, expected] of [
			['sample.hwp', 'application/x-hwp'],
			['sample.hwpx', 'application/hwp+zip'],
			['sample.hml', 'application/vnd.hancom.hwpml'],
			['template.hwt', 'application/x-hwp'],
		]) {
			const type = await contentType(name)
			assert(type === expected, `content type of ${name} is ${type}`)
		}
	}],

	['thumbnails show the first page, but not of protected documents', async () => {
		for (const name of ['sample.hwp', 'sample.hwpx']) {
			const response = await thumbnail(name)
			const type = response.headers.get('content-type')
			assert(response.status === 200 && type.startsWith('image/'), `${name} answered ${response.status} ${type}`)
		}
		for (const name of ['password.hwp', 'broken.hwp']) {
			const response = await thumbnail(name)
			assert(response.status === 404, `${name} answered ${response.status}`)
		}
	}],

	['log in', async () => {
		await page.goto(`${BASE}/login`)
		await page.fill('input[name="user"]', USER)
		await page.fill('input[name="password"]', PASSWORD)
		await page.click('button[type="submit"]')
		await page.waitForURL(/\/apps\//, { timeout: 60000 })
	}],

	['the WebAssembly CSP rule is only added where the viewer is loaded', async () => {
		const files = await page.goto(`${BASE}/apps/files/`)
		assert((files.headers()['content-security-policy'] ?? '').includes("'wasm-unsafe-eval'"), 'Files page has no wasm-unsafe-eval')
		if (await majorVersion() >= 36) {
			// Files can be opened from every page there
			return
		}
		const admin = await page.goto(`${BASE}/settings/admin`)
		assert(!(admin.headers()['content-security-policy'] ?? '').includes("'wasm-unsafe-eval'"), 'Admin settings page has wasm-unsafe-eval')
	}],

	['open a document and render its first page', async () => {
		await openFile('sample.hwp')
		await page.locator('.hwp-viewer__page canvas').first().waitFor({ timeout: 60000 })
		const indicator = (await page.locator('.hwp-viewer__page-indicator').innerText()).replace(/\s+/g, ' ')
		assert(indicator.includes('/ 3'), `page indicator is "${indicator}"`)
		await page.screenshot({ path: `${OUT_DIR}/viewer.png` })
	}],

	['equations are drawn with real characters, not Hancom font code points', async () => {
		const { count, pua } = await drawnText(page)
		assert(count > 0, 'nothing was drawn with fillText')
		assert(pua.length === 0, `drew private use characters: ${pua.slice(0, 5).join(', ')} (see docs/rhwp-0.9-equations.md)`)
	}],

	...viewerSteps(page),

	['go to the next page and zoom in', async () => {
		await page.locator('.hwp-viewer__page-input').fill('1')
		await page.keyboard.press('Enter')
		await page.locator('.hwp-viewer__button').nth(1).click()
		await page.waitForFunction(() => document.querySelector('.hwp-viewer__page-input')?.value === '2', null, { timeout: 10000 })
		const before = await page.locator('.hwp-viewer__zoom-label').innerText()
		await page.locator('.hwp-viewer__button').nth(3).click()
		await page.waitForFunction((before) => document.querySelector('.hwp-viewer__zoom-label')?.textContent.trim() !== before, before, { timeout: 10000 })
		await closeViewer()
	}],

	['open HWPX, HML and HWT documents', async () => {
		for (const name of ['sample.hwpx', 'sample.hml', 'template.hwt']) {
			await openFile(name)
			await page.locator('.hwp-viewer__page canvas').first().waitFor({ timeout: 60000 })
			await page.locator('.hwp-viewer__paragraph', { hasText: 'HWP Viewer 데모 문서' }).first().waitFor({ state: 'attached', timeout: 5000 })
			await closeViewer()
		}
	}],

	['ask for the password of a protected document', async () => {
		await openFile('password.hwp')
		const input = page.locator('.hwp-viewer__password input[type=password]')
		await input.waitFor({ timeout: 60000 })
		await input.fill('wrong password')
		await page.click('.hwp-viewer__password button[type=submit]')
		await page.locator('.hwp-viewer__error-text').waitFor({ timeout: 15000 })
		await input.fill(FIXTURE_PASSWORD)
		await page.click('.hwp-viewer__password button[type=submit]')
		await page.locator('.hwp-viewer__page canvas').first().waitFor({ timeout: 30000 })
		await closeViewer()
	}],

	['explain when a file is not a valid document', async () => {
		await openFile('broken.hwp')
		await page.locator('.hwp-viewer__status[role=alert]').waitFor({ timeout: 60000 })
		await closeViewer()
	}],

	['open a document from a public share link', async () => {
		const shareUrl = await createShareLink(`/${FOLDER}`)
		await publicPage.goto(shareUrl)
		await publicPage.locator('[data-cy-files-list-row-name="sample.hwp"] .files-list__row-name').first().click({ timeout: 60000 })
		await publicPage.locator('.hwp-viewer__page canvas').first().waitFor({ timeout: 60000 })
	}],

	['a share link that hides downloads offers no printing and copying', async () => {
		await publicPage.goto(await createShareLink(`/${FOLDER}`, { hideDownload: true }))
		await publicPage.locator('[data-cy-files-list-row-name="sample.hwp"] .files-list__row-name').first().click({ timeout: 60000 })
		await publicPage.locator('.hwp-viewer__page canvas').first().waitFor({ timeout: 60000 })
		assert(await publicPage.locator('.hwp-viewer__button--search').count() === 1, 'search is missing')
		assert(await publicPage.locator('.hwp-viewer__button--print').count() === 0, 'printing is offered')
		const selectable = await publicPage.locator('.hwp-viewer__text').first().evaluate((element) => getComputedStyle(element).userSelect)
		assert(selectable === 'none', 'text can be selected')
	}],

	['no JavaScript errors on the page', async () => {
		const ours = errors.filter((message) => /hwp|rhwp|wasm/i.test(message))
		assert(ours.length === 0, ours.join('\n'))
	}],
])

await browser.close()
