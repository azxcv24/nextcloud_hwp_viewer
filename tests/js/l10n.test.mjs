/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import vm from 'node:vm'

const root = path.resolve(import.meta.dirname, '..', '..')
const files = fs.readdirSync(path.join(root, 'l10n')).filter((name) => name.endsWith('.json'))

/**
 * @return {Set<string>} every text passed to t() in the source code
 */
function sourceStrings() {
	const strings = new Set()
	for (const entry of fs.readdirSync(path.join(root, 'src'), { recursive: true, withFileTypes: true })) {
		if (entry.isFile()) {
			const code = fs.readFileSync(path.join(entry.parentPath, entry.name), 'utf8')
			for (const [, text] of code.matchAll(/\bt\('hwpviewerapp', '((?:[^'\\]|\\.)*)'/g)) {
				strings.add(text)
			}
		}
	}
	return strings
}

const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort()

for (const name of files) {
	test(`${name} has every text and nothing else`, () => {
		const { translations } = JSON.parse(fs.readFileSync(path.join(root, 'l10n', name), 'utf8'))
		assert.deepEqual(new Set(Object.keys(translations)), sourceStrings())
		for (const [source, text] of Object.entries(translations)) {
			assert.notEqual(text.trim(), '', source)
			assert.deepEqual(placeholders(text), placeholders(source), source)
		}
	})

	test(`${name} and its .js file are the same (npm run l10n)`, () => {
		const { translations } = JSON.parse(fs.readFileSync(path.join(root, 'l10n', name), 'utf8'))
		let registered = null
		const code = fs.readFileSync(path.join(root, 'l10n', name.replace(/json$/, 'js')), 'utf8')
		vm.runInNewContext(code, { OC: { L10N: { register: (app, texts) => { registered = { app, texts: { ...texts } } } } } })
		assert.deepEqual(registered, { app: 'hwpviewerapp', texts: translations })
	})
}
