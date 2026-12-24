/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Writes l10n/*.js from l10n/*.json. Nextcloud needs both: the server reads
// the .json files, the browser loads the .js files.

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const folder = path.join(process.cwd(), 'l10n')
for (const name of fs.readdirSync(folder).filter((file) => file.endsWith('.json'))) {
	const { translations, pluralForm } = JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8'))
	const lines = Object.entries(translations).map(([source, text]) => `    ${JSON.stringify(source)} : ${JSON.stringify(text)}`)
	fs.writeFileSync(path.join(folder, name.replace(/json$/, 'js')), `OC.L10N.register(
    "hwpviewerapp",
    {
${lines.join(',\n')}
},
${JSON.stringify(pluralForm)});
`)
}
