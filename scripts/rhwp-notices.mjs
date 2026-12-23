/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Copies the license files of the installed @rhwp/core version to
// third_party/rhwp/, from where they get into the release archive.
//
//   node scripts/rhwp-notices.mjs          copy them
//   node scripts/rhwp-notices.mjs --check  fail if they are outdated

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const root = process.cwd()
const source = path.join(root, 'node_modules', '@rhwp', 'core')
const target = path.join(root, 'third_party', 'rhwp')
const check = process.argv.includes('--check')

// Our own file in that folder
const KEEP = ['README.md']

/**
 * @param {string} name path in the notices folder
 * @return {boolean} whether we need it
 */
function isNeeded(name) {
	// Licenses of decorative fonts for the rhwp editor. Neither the npm
	// package nor this app contains those fonts, and the files have 4 MB.
	return !name.endsWith('.pdf')
}

/** @type {Map<string, Buffer>} */
const files = new Map([['LICENSE', fs.readFileSync(path.join(source, 'LICENSE'))]])
const notices = path.join(source, 'notices')
for (const entry of fs.readdirSync(notices, { recursive: true, withFileTypes: true })) {
	const file = path.join(entry.parentPath, entry.name)
	const name = path.relative(notices, file).split(path.sep).join('/')
	if (entry.isFile() && isNeeded(name)) {
		files.set(name, fs.readFileSync(file))
	}
}

const outdated = [...files].filter(([name, content]) => {
	const file = path.join(target, name)
	return !fs.existsSync(file) || !fs.readFileSync(file).equals(content)
}).map(([name]) => name)
const stale = fs.readdirSync(target, { recursive: true, withFileTypes: true })
	.filter((entry) => entry.isFile())
	.map((entry) => path.relative(target, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
	.filter((name) => !files.has(name) && !KEEP.includes(name))

const { version } = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'))
if (check) {
	if (outdated.length + stale.length > 0) {
		console.error(`third_party/rhwp/ does not match @rhwp/core ${version}, run \`npm run notices\`:\n  ${[...outdated, ...stale].join('\n  ')}`)
		process.exitCode = 1
	} else {
		console.info(`third_party/rhwp/ matches @rhwp/core ${version}`)
	}
} else {
	for (const name of outdated) {
		const file = path.join(target, name)
		fs.mkdirSync(path.dirname(file), { recursive: true })
		fs.writeFileSync(file, files.get(name))
	}
	for (const name of stale) {
		fs.unlinkSync(path.join(target, name))
	}
	console.info(`Copied the license files of @rhwp/core ${version} (${outdated.length} changed, ${stale.length} removed)`)
}
