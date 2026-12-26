/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Prints the text of the GitHub release: how to install this version and its
// section of CHANGELOG.md. Fails when the changelog does not have one.
//
//   node scripts/release-notes.mjs <owner/repository>

import fs from 'node:fs'
import process from 'node:process'

const [repository] = process.argv.slice(2)
if (!repository) {
	throw new Error('usage: node scripts/release-notes.mjs <owner/repository>')
}

const info = fs.readFileSync('appinfo/info.xml', 'utf8')
const [, version] = info.match(/<version>([^<]+)<\/version>/)
const [, minimum, maximum] = info.match(/<nextcloud min-version="(\d+)" max-version="(\d+)"/)

const section = fs.readFileSync('CHANGELOG.md', 'utf8')
	.split(/^## /m)
	.find((part) => part.startsWith(`[${version}]`))
if (!section) {
	throw new Error(`CHANGELOG.md has no section "## [${version}]"`)
}
const changes = section
	// Without the heading and the link definitions at the end of the file
	.replace(/^.*\n/, '')
	.replace(/^\[[^\]]+\]: \S+$/gm, '')
	// Relative links only work inside the repository
	.replace(/\]\((?!https?:|#)([^)]+)\)/g, `](https://github.com/${repository}/blob/v${version}/$1)`)
	// GitHub shows every line break of a release text
	.replace(/\n {2,}(?=[^\s*-])/g, ' ')
	.trim()

console.info(`## 설치 / Installation

\`\`\`bash
cd /var/www/nextcloud/custom_apps
curl -LO https://github.com/${repository}/releases/download/v${version}/hwpviewerapp.tar.gz
tar -xzf hwpviewerapp.tar.gz && rm hwpviewerapp.tar.gz
chown -R www-data:www-data hwpviewerapp
sudo -u www-data php ../occ app:enable hwpviewerapp   # 처음 설치할 때 / first installation
sudo -u www-data php ../occ upgrade                   # 이전 버전이 있을 때 / update
\`\`\`

지원 버전은 Nextcloud ${minimum} ~ ${maximum}입니다. 자세한 안내는 [README](https://github.com/${repository}#readme)를 참고하세요.
Supports Nextcloud ${minimum} to ${maximum}. See the [README](https://github.com/${repository}/blob/main/README.en.md) for details.

## 변경 내용 / Changes

${changes}`)
