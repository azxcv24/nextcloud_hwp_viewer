/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

export const OUT_DIR = process.env.E2E_OUT ?? 'e2e-results'
export const FIXTURES = path.resolve(import.meta.dirname, 'fixtures')
export const SAMPLE = path.resolve(import.meta.dirname, '..', '..', 'demo', 'sample', 'sample.hwp')
// Password of fixtures/password.hwp
export const FIXTURE_PASSWORD = 'hwpviewer'

fs.mkdirSync(OUT_DIR, { recursive: true })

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
