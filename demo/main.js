/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Stand-alone demo of the viewer, published on GitHub Pages.
// It mounts the same HwpViewer component the Nextcloud app uses.

import { register, setLanguage } from '@nextcloud/l10n'
import Vue from 'vue'

import koTranslations from '../l10n/ko.json'
import DemoApp from './DemoApp.vue'
import { detectLanguage } from './i18n.js'
import './demo.css'

const language = detectLanguage()
setLanguage(language)
if (language === 'ko') {
	register('hwpviewerapp', koTranslations.translations)
}

export default new Vue({
	el: '#app',
	render: (h) => h(DemoApp, { props: { language } }),
})
