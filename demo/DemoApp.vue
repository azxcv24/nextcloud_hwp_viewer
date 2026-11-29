<!--
  - SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<div class="demo"
		:class="{ 'demo--viewing': file !== null }"
		@dragenter.prevent="onDragEnter"
		@dragover.prevent
		@dragleave="onDragLeave"
		@drop.prevent="onDrop">
		<header class="demo__header">
			<a class="demo__brand" :href="repoUrl">
				<img src="logo.svg"
					alt=""
					width="32"
					height="32">
				<span class="demo__brand-text">
					<strong>HWP Viewer</strong>
					<small>{{ m.tagline }}</small>
				</span>
			</a>
			<nav class="demo__nav">
				<a :href="otherLanguageUrl" :lang="otherLanguage">{{ m.language }}</a>
				<a class="demo__button demo__button--ghost" :href="repoUrl">GitHub</a>
			</nav>
		</header>

		<main v-if="file === null" class="demo__intro">
			<h1>{{ m.headline }}</h1>
			<p class="demo__lead">
				{{ m.lead }}
			</p>

			<label class="demo__drop" :class="{ 'demo__drop--active': dragging }">
				<input class="demo__file-input"
					type="file"
					accept=".hwp,.hwpx,.hml"
					@change="onPick">
				<svg class="demo__drop-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.upload" /></svg>
				<span class="demo__drop-title">{{ m.drop }}</span>
				<span class="demo__drop-or">{{ m.or }}</span>
				<span class="demo__button">{{ m.choose }}</span>
			</label>

			<button type="button" class="demo__button demo__button--secondary" @click="openSample">
				{{ m.sample }}
			</button>

			<p class="demo__privacy">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.lock" /></svg>
				{{ m.privacy }}
			</p>
			<p v-if="error" class="demo__error" role="alert">
				{{ error }}
			</p>
		</main>

		<section v-else class="demo__viewer" :aria-label="file.name">
			<div class="demo__viewer-bar">
				<span class="demo__file-name">{{ file.name }}</span>
				<button type="button" class="demo__button demo__button--ghost" @click="close">
					{{ m.openOther }}
				</button>
			</div>
			<div class="demo__viewer-body">
				<DemoViewer :key="file.key"
					:src="file.url"
					:basename="file.name"
					:filename="'/' + file.name"
					:mime="file.mime"
					:active="true" />
			</div>
		</section>

		<footer v-if="file === null" class="demo__footer">
			<p>
				<a :href="installUrl">{{ m.install }}</a>
				·
				<a :href="repoUrl">{{ m.source }}</a>
				·
				<a href="third-party-notices.txt">{{ m.licenses }}</a>
			</p>
			<p>{{ m.footer }}</p>
			<p class="demo__trademark">
				{{ m.trademark }}
			</p>
		</footer>

		<div v-if="dragging && file !== null" class="demo__drop-overlay">
			{{ m.dropHere }}
		</div>
	</div>
</template>

<script>
import { mdiLockOutline, mdiTrayArrowUp } from '@mdi/js'

import HwpViewer from '../src/views/HwpViewer.vue'
import { messages } from './i18n.js'
import sampleUrl from './sample/sample.hwp'

const REPO_URL = 'https://github.com/azxcv24/nextcloud_hwp_viewer'
const EXTENSIONS = {
	hwp: 'application/x-hwp',
	hwpx: 'application/hwp+zip',
	hml: 'application/vnd.hancom.hwpml',
}

// In Nextcloud the Viewer app passes these props to its handlers.
const DemoViewer = {
	name: 'DemoViewer',
	extends: HwpViewer,
	props: {
		active: { type: Boolean, default: false },
		basename: { type: String, required: true },
		filename: { type: String, required: true },
		src: { type: String, required: true },
		mime: { type: String, required: true },
	},
}

let fileCounter = 0

export default {
	name: 'DemoApp',

	components: {
		DemoViewer,
	},

	props: {
		language: {
			type: String,
			required: true,
		},
	},

	data() {
		return {
			file: null,
			dragging: false,
			error: '',
			repoUrl: REPO_URL,
			icons: {
				upload: mdiTrayArrowUp,
				lock: mdiLockOutline,
			},
		}
	},

	computed: {
		m() {
			return messages(this.language)
		},
		otherLanguage() {
			return this.language === 'ko' ? 'en' : 'ko'
		},
		otherLanguageUrl() {
			return `?lang=${this.otherLanguage}`
		},
		installUrl() {
			return this.language === 'ko'
				? `${REPO_URL}#설치`
				: `${REPO_URL}/blob/main/README.en.md#installation`
		},
	},

	created() {
		this.dragDepth = 0
	},

	beforeDestroy() {
		this.release()
	},

	methods: {
		/**
		 * @param {File} file a file picked or dropped by the visitor
		 */
		openFile(file) {
			const extension = file.name.split('.').pop().toLowerCase()
			if (!EXTENSIONS[extension]) {
				this.error = this.m.notHwp
				return
			}
			this.error = ''
			this.show({
				name: file.name,
				url: URL.createObjectURL(file),
				mime: EXTENSIONS[extension],
				objectUrl: true,
			})
		},

		openSample() {
			this.error = ''
			this.show({
				name: this.language === 'ko' ? 'HWP Viewer 데모 문서.hwp' : 'HWP Viewer sample.hwp',
				url: sampleUrl,
				mime: EXTENSIONS.hwp,
				objectUrl: false,
			})
		},

		show(file) {
			this.release()
			this.file = { ...file, key: ++fileCounter }
			window.scrollTo(0, 0)
		},

		close() {
			this.release()
			this.file = null
		},

		release() {
			if (this.file?.objectUrl) {
				URL.revokeObjectURL(this.file.url)
			}
		},

		onPick(event) {
			const [file] = event.target.files
			if (file) {
				this.openFile(file)
			}
			event.target.value = ''
		},

		onDragEnter() {
			this.dragDepth++
			this.dragging = true
		},

		onDragLeave() {
			this.dragDepth = Math.max(0, this.dragDepth - 1)
			if (this.dragDepth === 0) {
				this.dragging = false
			}
		},

		onDrop(event) {
			this.dragDepth = 0
			this.dragging = false
			const [file] = event.dataTransfer?.files ?? []
			if (file) {
				this.openFile(file)
			}
		},
	},
}
</script>
