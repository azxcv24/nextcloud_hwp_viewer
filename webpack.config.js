// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later
const webpackConfig = require('@nextcloud/webpack-vue-config')

// Ship the rhwp WebAssembly binary as a separate file next to the scripts.
// It is only downloaded when an HWP file is actually opened.
webpackConfig.module.rules.push({
	test: /\.wasm$/,
	type: 'asset/resource',
	generator: {
		filename: 'hwpviewerapp-[name][ext]?v=[contenthash]',
	},
})

// The rhwp renderer (~12 MB of WebAssembly) is expected to be large.
webpackConfig.performance = {
	hints: false,
}

// vue-loader 15 imports component styles as `import style0 from ...` and only
// uses the value for CSS modules. css-loader 7 has no default export, which
// webpack reports although the styles are injected fine.
webpackConfig.ignoreWarnings = [
	/export 'default' \(imported as 'style\d+'\) was not found/,
]

module.exports = webpackConfig
