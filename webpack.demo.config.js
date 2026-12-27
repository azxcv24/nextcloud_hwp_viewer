// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

// Builds the stand-alone online demo (demo/) into demo-dist/ for GitHub Pages.
const fs = require('node:fs')
const path = require('node:path')
const webpack = require('webpack')

const appConfig = require('./webpack.config.js')

/** Copies static files next to the bundle. */
class CopyStaticFiles {
	constructor(files) {
		this.files = files
	}

	apply(compiler) {
		compiler.hooks.thisCompilation.tap('CopyStaticFiles', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'CopyStaticFiles', stage: webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL }, () => {
				for (const [from, to] of this.files) {
					compilation.emitAsset(to, new webpack.sources.RawSource(fs.readFileSync(path.resolve(__dirname, from))))
				}
			})
		})
	}
}

module.exports = {
	...appConfig,
	entry: {
		demo: path.resolve(__dirname, 'demo', 'main.js'),
	},
	output: {
		...appConfig.output,
		path: path.resolve(__dirname, 'demo-dist'),
		// The demo is served from a sub path on GitHub Pages
		publicPath: 'auto',
		filename: '[name].js',
		chunkFilename: '[name].[contenthash:8].js',
	},
	module: {
		...appConfig.module,
		rules: [
			...appConfig.module.rules,
			{
				test: /\.hwp$/,
				type: 'asset/resource',
				generator: { filename: 'sample/[name].[contenthash:8][ext]' },
			},
		],
	},
	plugins: [
		...appConfig.plugins,
		new CopyStaticFiles([
			['demo/index.html', 'index.html'],
			['docs/logo.svg', 'logo.svg'],
			// Shown when someone shares the link
			['screenshots/search.png', 'preview.png'],
			// Serve the files as they are, without Jekyll
			['demo/.nojekyll', '.nojekyll'],
		]),
	],
}
