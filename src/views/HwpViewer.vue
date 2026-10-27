<!--
  - SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<div class="hwp-viewer">
		<div v-if="pages.length > 0"
			class="hwp-viewer__toolbar"
			role="toolbar"
			:aria-label="t('hwpviewerapp', 'Document controls')">
			<button type="button"
				class="hwp-viewer__button"
				:disabled="currentPage <= 1"
				:title="t('hwpviewerapp', 'Previous page')"
				:aria-label="t('hwpviewerapp', 'Previous page')"
				@click="goToPage(currentPage - 1)">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.previous" /></svg>
			</button>
			<span class="hwp-viewer__page-indicator">
				<input class="hwp-viewer__page-input"
					type="text"
					inputmode="numeric"
					:value="currentPage"
					:aria-label="t('hwpviewerapp', 'Current page')"
					@change="onPageInput">
				<span aria-hidden="true">/</span>
				<span>{{ pages.length }}</span>
			</span>
			<button type="button"
				class="hwp-viewer__button"
				:disabled="currentPage >= pages.length"
				:title="t('hwpviewerapp', 'Next page')"
				:aria-label="t('hwpviewerapp', 'Next page')"
				@click="goToPage(currentPage + 1)">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.next" /></svg>
			</button>
			<span class="hwp-viewer__separator" />
			<button type="button"
				class="hwp-viewer__button"
				:disabled="zoom <= minZoom"
				:title="t('hwpviewerapp', 'Zoom out')"
				:aria-label="t('hwpviewerapp', 'Zoom out')"
				@click="zoomOut">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.zoomOut" /></svg>
			</button>
			<span class="hwp-viewer__zoom-label" aria-live="polite">{{ zoomPercent }}%</span>
			<button type="button"
				class="hwp-viewer__button"
				:disabled="zoom >= maxZoom"
				:title="t('hwpviewerapp', 'Zoom in')"
				:aria-label="t('hwpviewerapp', 'Zoom in')"
				@click="zoomIn">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.zoomIn" /></svg>
			</button>
			<button type="button"
				class="hwp-viewer__button"
				:title="t('hwpviewerapp', 'Fit to width')"
				:aria-label="t('hwpviewerapp', 'Fit to width')"
				@click="fitToWidth">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.fitWidth" /></svg>
			</button>
		</div>

		<div ref="scroller"
			class="hwp-viewer__scroller"
			tabindex="0"
			@scroll.passive="onScroll"
			@keydown="onKeydown">
			<div class="hwp-viewer__pages">
				<div v-for="page in pages"
					:key="page.index"
					class="hwp-viewer__page"
					:data-page="page.index"
					:style="pageStyle(page)"
					role="img"
					:aria-label="t('hwpviewerapp', 'Page {page}', { page: page.index + 1 })" />
			</div>
		</div>

		<div v-if="loading" class="hwp-viewer__status">
			<span class="icon-loading" />
			<p>{{ t('hwpviewerapp', 'Loading document …') }}</p>
		</div>

		<form v-else-if="needsPassword"
			class="hwp-viewer__status hwp-viewer__password"
			@submit.prevent="submitPassword">
			<svg class="hwp-viewer__status-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.lock" /></svg>
			<label :for="passwordInputId">{{ t('hwpviewerapp', 'This document is protected with a password.') }}</label>
			<input :id="passwordInputId"
				ref="password"
				v-model="password"
				type="password"
				autocomplete="off"
				:placeholder="t('hwpviewerapp', 'Password')">
			<p v-if="wrongPassword" class="hwp-viewer__error-text">
				{{ t('hwpviewerapp', 'Wrong password, please try again.') }}
			</p>
			<button type="submit" class="primary" :disabled="password === '' || opening">
				{{ t('hwpviewerapp', 'Open') }}
			</button>
		</form>

		<div v-else-if="errorMessage" class="hwp-viewer__status" role="alert">
			<svg class="hwp-viewer__status-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.error" /></svg>
			<p>{{ errorMessage }}</p>
			<p v-if="errorDetail" class="hwp-viewer__error-detail">
				{{ errorDetail }}
			</p>
		</div>
	</div>
</template>

<script>
import {
	mdiAlertCircleOutline,
	mdiArrowExpandHorizontal,
	mdiChevronLeft,
	mdiChevronRight,
	mdiLockOutline,
	mdiMagnifyMinusOutline,
	mdiMagnifyPlusOutline,
} from '@mdi/js'
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'

import { isPasswordRequired, isWrongPassword } from '../services/errors.js'

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4]
// Space between pages, in CSS pixels. Keep in sync with the stylesheet.
const PAGE_GAP = 16
// Browsers refuse to draw very large canvases; stay well below their limits.
const MAX_CANVAS_PIXELS = 16 * 1024 * 1024

let instanceCounter = 0

/**
 * Load the renderer on first use, so that the 12 MB WebAssembly file is
 * only downloaded when someone actually opens an HWP document.
 *
 * @return {Promise<object>}
 */
async function loadRenderer() {
	const { loadRhwp } = await import(/* webpackChunkName: "rhwp" */ '../services/rhwp.js')
	return loadRhwp()
}

export default {
	name: 'HwpViewer',

	data() {
		return {
			loading: true,
			opening: false,
			pages: [],
			zoom: 1,
			currentPage: 1,
			needsPassword: false,
			wrongPassword: false,
			password: '',
			errorMessage: '',
			errorDetail: '',
			minZoom: ZOOM_STEPS[0],
			maxZoom: ZOOM_STEPS[ZOOM_STEPS.length - 1],
			passwordInputId: `hwpviewerapp-password-${++instanceCounter}`,
			icons: {
				previous: mdiChevronLeft,
				next: mdiChevronRight,
				zoomIn: mdiMagnifyPlusOutline,
				zoomOut: mdiMagnifyMinusOutline,
				fitWidth: mdiArrowExpandHorizontal,
				lock: mdiLockOutline,
				error: mdiAlertCircleOutline,
			},
		}
	},

	computed: {
		zoomPercent() {
			return Math.round(this.zoom * 100)
		},
	},

	watch: {
		active(active) {
			if (active) {
				this.load()
			}
		},

		zoom() {
			this.onZoomChanged()
		},
	},

	created() {
		// Kept out of data() on purpose: Vue must not observe WebAssembly
		// objects or our rendering bookkeeping.
		this.renderer = null
		this.doc = null
		this.bytes = null
		this.observer = null
		this.visiblePages = new Set()
		this.renderedScale = new Map()
		this.renderFrame = null
		this.scrollFrame = null
		this.resizeTimer = null
		this.wheelDelta = 0
		// 'auto': fit to width but never above 100%, 'fit': fit to width, 'manual'
		this.zoomMode = 'auto'
		this.loadStarted = false
		this.isDestroyed = false
	},

	mounted() {
		this.$refs.scroller.addEventListener('wheel', this.onWheel, { passive: false })
		window.addEventListener('resize', this.onResize)
		if (this.active) {
			this.load()
		}
	},

	beforeDestroy() {
		this.isDestroyed = true
		this.$refs.scroller?.removeEventListener('wheel', this.onWheel)
		window.removeEventListener('resize', this.onResize)
		this.observer?.disconnect()
		cancelAnimationFrame(this.renderFrame)
		cancelAnimationFrame(this.scrollFrame)
		clearTimeout(this.resizeTimer)
		this.freeDocument()
	},

	methods: {
		t,

		async load() {
			if (this.loadStarted) {
				return
			}
			this.loadStarted = true

			const [renderer, download] = await Promise.allSettled([
				loadRenderer(),
				this.downloadFile(),
			])
			if (this.isDestroyed) {
				return
			}
			if (renderer.status === 'rejected') {
				this.showError(t('hwpviewerapp', 'Could not load the HWP renderer.'), this.rendererErrorHint(renderer.reason), renderer.reason)
				return
			}
			if (download.status === 'rejected') {
				this.showError(t('hwpviewerapp', 'Could not download the file.'), download.reason?.message, download.reason)
				return
			}

			this.renderer = renderer.value
			this.bytes = download.value
			this.openDocument(null)
		},

		async downloadFile() {
			const response = await axios.get(this.src, { responseType: 'arraybuffer' })
			return new Uint8Array(response.data)
		},

		/**
		 * @param {string|null} password password for protected documents
		 */
		openDocument(password) {
			const { HwpDocument } = this.renderer
			let doc
			try {
				doc = password === null
					? new HwpDocument(this.bytes)
					: HwpDocument.openWithPassword(this.bytes, password)
			} catch (error) {
				if (password === null && isPasswordRequired(error)) {
					this.askForPassword(false)
				} else if (password !== null && isWrongPassword(error)) {
					this.askForPassword(true)
				} else {
					this.showError(
						t('hwpviewerapp', 'This document could not be opened. It may be damaged or in an unsupported format.'),
						String(error?.message ?? error),
						error,
					)
				}
				return
			}

			this.doc = doc
			this.bytes = null
			this.needsPassword = false
			this.wrongPassword = false
			this.password = ''
			try {
				// Used for file name fields in headers and footers.
				doc.setFileName(this.basename)
			} catch (error) {
				// Not important enough to fail for.
			}

			try {
				const pageCount = doc.pageCount()
				const pages = []
				for (let index = 0; index < pageCount; index++) {
					const info = JSON.parse(doc.getPageInfo(index))
					pages.push({ index, width: info.width, height: info.height })
				}
				if (pages.length === 0) {
					throw new Error('The document has no pages')
				}
				this.pages = pages
			} catch (error) {
				this.showError(t('hwpviewerapp', 'This document could not be opened. It may be damaged or in an unsupported format.'), String(error?.message ?? error), error)
				return
			}

			this.loading = false
			this.$nextTick(() => {
				if (this.isDestroyed) {
					return
				}
				this.zoom = this.autoZoom()
				this.$nextTick(() => {
					this.startObserving()
					this.$refs.scroller.focus({ preventScroll: true })
					this.notifyLoaded()
				})
			})
		},

		/**
		 * @param {boolean} wrong whether the previous attempt used a wrong password
		 */
		askForPassword(wrong) {
			this.loading = false
			this.opening = false
			this.needsPassword = true
			this.wrongPassword = wrong
			this.notifyLoaded()
			this.$nextTick(() => this.$refs.password?.focus())
		},

		submitPassword() {
			if (this.password === '' || this.opening) {
				return
			}
			this.opening = true
			this.wrongPassword = false
			// Let the button state update before the synchronous parse.
			requestAnimationFrame(() => {
				if (this.isDestroyed) {
					return
				}
				this.openDocument(this.password)
				this.opening = false
			})
		},

		showError(message, detail, error) {
			if (error) {
				console.error('[hwpviewerapp]', message, error)
			}
			this.loading = false
			this.needsPassword = false
			this.errorMessage = message
			this.errorDetail = detail ?? ''
			this.notifyLoaded()
		},

		rendererErrorHint(error) {
			const message = String(error?.message ?? error)
			if (/Refused to compile|unsafe-eval|wasm-eval|disallowed by embedder|Content Security Policy/i.test(message)) {
				return t('hwpviewerapp', 'The security policy (CSP) of this page blocks WebAssembly, which is needed to display HWP files.') + ' (' + message + ')'
			}
			if (/failed to fetch|NetworkError|Load failed|\b40[34]\b/i.test(message)) {
				return t('hwpviewerapp', 'The renderer file (.wasm) could not be downloaded. Make sure the web server serves .wasm files.') + ' (' + message + ')'
			}
			return message
		},

		notifyLoaded() {
			// Provided by the Viewer app
			if (typeof this.doneLoading === 'function') {
				this.doneLoading()
			}
		},

		freeDocument() {
			try {
				this.doc?.free()
			} catch (error) {
				// The WebAssembly object is already gone.
			}
			this.doc = null
			this.bytes = null
		},

		pageStyle(page) {
			return {
				width: `${page.width * this.zoom}px`,
				height: `${page.height * this.zoom}px`,
			}
		},

		pageElement(index) {
			return this.$refs.scroller?.querySelector(`[data-page="${index}"]`) ?? null
		},

		// Rendering ----------------------------------------------------------

		startObserving() {
			this.observer = new IntersectionObserver(this.onIntersection, {
				root: this.$refs.scroller,
				// Render a bit ahead of scrolling, drop pages far away.
				rootMargin: '50% 0px',
			})
			this.$refs.scroller.querySelectorAll('.hwp-viewer__page').forEach((element) => {
				this.observer.observe(element)
			})
		},

		onIntersection(entries) {
			for (const entry of entries) {
				const index = Number(entry.target.dataset.page)
				if (entry.isIntersecting) {
					this.visiblePages.add(index)
				} else {
					this.visiblePages.delete(index)
					// Free the canvas memory of pages that scrolled away.
					entry.target.replaceChildren()
					this.renderedScale.delete(index)
				}
			}
			this.scheduleRender()
		},

		scheduleRender() {
			if (this.renderFrame !== null) {
				return
			}
			this.renderFrame = requestAnimationFrame(() => {
				this.renderFrame = null
				this.renderNextPage()
			})
		},

		/**
		 * Render one page per frame, the one closest to the current page
		 * first, so scrolling stays responsive on long documents.
		 */
		renderNextPage() {
			if (!this.doc || this.isDestroyed) {
				return
			}
			const anchor = this.currentPage - 1
			let next = null
			for (const index of this.visiblePages) {
				if (this.renderedScale.get(index) === this.renderScale(this.pages[index])) {
					continue
				}
				if (next === null || Math.abs(index - anchor) < Math.abs(next - anchor)) {
					next = index
				}
			}
			if (next === null) {
				return
			}
			this.renderPage(next)
			this.scheduleRender()
		},

		renderPage(index) {
			const element = this.pageElement(index)
			const page = this.pages[index]
			if (!element || !page) {
				return
			}
			const scale = this.renderScale(page)
			// Mark first so a page that fails to render is not retried forever.
			this.renderedScale.set(index, scale)

			const canvas = document.createElement('canvas')
			canvas.className = 'hwp-viewer__canvas'
			try {
				this.doc.renderPageToCanvas(index, canvas, scale)
			} catch (error) {
				console.error('[hwpviewerapp] Could not render page', index + 1, error)
				const message = document.createElement('p')
				message.className = 'hwp-viewer__page-error'
				message.textContent = t('hwpviewerapp', 'This page could not be displayed.')
				element.replaceChildren(message)
				return
			}
			element.replaceChildren(canvas)
		},

		/**
		 * Canvas resolution: the zoom times the screen pixel density, capped
		 * so huge pages at high zoom do not exceed browser canvas limits.
		 *
		 * @param {{width: number, height: number}} page page size in CSS pixels
		 * @return {number}
		 */
		renderScale(page) {
			const wanted = this.zoom * (window.devicePixelRatio || 1)
			const limit = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, page.width * page.height))
			return Math.round(Math.min(wanted, limit) * 1000) / 1000
		},

		// Navigation ---------------------------------------------------------

		onScroll() {
			if (this.scrollFrame !== null) {
				return
			}
			this.scrollFrame = requestAnimationFrame(() => {
				this.scrollFrame = null
				this.updateCurrentPage()
			})
		},

		updateCurrentPage() {
			const scroller = this.$refs.scroller
			if (!scroller) {
				return
			}
			// The page that covers the upper third of the view is "current".
			const line = scroller.scrollTop + scroller.clientHeight / 3
			const elements = scroller.querySelectorAll('.hwp-viewer__page')
			let current = elements.length
			for (let index = 0; index < elements.length; index++) {
				const element = elements[index]
				if (element.offsetTop + element.offsetHeight + PAGE_GAP / 2 >= line) {
					current = index + 1
					break
				}
			}
			this.currentPage = Math.max(1, current)
		},

		goToPage(pageNumber) {
			const target = Math.min(Math.max(1, Math.round(pageNumber)), this.pages.length)
			const element = this.pageElement(target - 1)
			if (!element) {
				return
			}
			// Line the page up where the first page starts, below the toolbar.
			const firstPage = this.pageElement(0)
			this.$refs.scroller.scrollTop = element.offsetTop - (firstPage?.offsetTop ?? 0)
			this.currentPage = target
		},

		onPageInput(event) {
			const value = parseInt(event.target.value, 10)
			if (!Number.isNaN(value)) {
				this.goToPage(value)
			}
			event.target.value = this.currentPage
		},

		onKeydown(event) {
			if (event.target.tagName === 'INPUT' || event.altKey || event.metaKey) {
				return
			}
			if (event.key === '+' || event.key === '=') {
				event.preventDefault()
				this.zoomIn()
			} else if (event.key === '-') {
				event.preventDefault()
				this.zoomOut()
			} else if (event.key === '0' && !event.ctrlKey) {
				event.preventDefault()
				this.setZoom(1)
			}
		},

		// Zoom ---------------------------------------------------------------

		fitWidthZoom() {
			const scroller = this.$refs.scroller
			const widest = Math.max(...this.pages.map((page) => page.width))
			if (!scroller || !widest) {
				return 1
			}
			const available = scroller.clientWidth - 2 * PAGE_GAP
			return Math.min(Math.max(available / widest, this.minZoom), this.maxZoom)
		},

		autoZoom() {
			return this.zoomMode === 'fit' ? this.fitWidthZoom() : Math.min(1, this.fitWidthZoom())
		},

		setZoom(zoom) {
			this.zoomMode = 'manual'
			this.zoom = Math.min(Math.max(zoom, this.minZoom), this.maxZoom)
		},

		zoomIn() {
			const next = ZOOM_STEPS.find((step) => step > this.zoom + 0.001)
			this.setZoom(next ?? this.maxZoom)
		},

		zoomOut() {
			const previous = [...ZOOM_STEPS].reverse().find((step) => step < this.zoom - 0.001)
			this.setZoom(previous ?? this.minZoom)
		},

		fitToWidth() {
			this.zoomMode = 'fit'
			this.zoom = this.fitWidthZoom()
		},

		onZoomChanged() {
			const scroller = this.$refs.scroller
			if (!scroller || this.pages.length === 0) {
				return
			}
			// Keep the same part of the document in view.
			const verticalRatio = scroller.scrollHeight > 0 ? scroller.scrollTop / scroller.scrollHeight : 0
			const horizontalRatio = scroller.scrollWidth > 0 ? scroller.scrollLeft / scroller.scrollWidth : 0
			this.$nextTick(() => {
				scroller.scrollTop = verticalRatio * scroller.scrollHeight
				scroller.scrollLeft = horizontalRatio * scroller.scrollWidth
				// Swiping to the next file would fight with panning a wide page.
				this.$emit('update:canSwipe', scroller.scrollWidth <= scroller.clientWidth + 1)
				this.scheduleRender()
			})
		},

		onWheel(event) {
			// Ctrl + wheel and touchpad pinch zoom the document, not the page.
			if (!event.ctrlKey || this.pages.length === 0) {
				return
			}
			event.preventDefault()
			this.wheelDelta += event.deltaY
			if (Math.abs(this.wheelDelta) >= 40) {
				if (this.wheelDelta < 0) {
					this.zoomIn()
				} else {
					this.zoomOut()
				}
				this.wheelDelta = 0
			}
		},

		onResize() {
			clearTimeout(this.resizeTimer)
			this.resizeTimer = setTimeout(() => {
				if (this.pages.length > 0 && this.zoomMode !== 'manual') {
					this.zoom = this.autoZoom()
				}
				// The pixel density changes when the window moves to another screen.
				this.scheduleRender()
			}, 150)
		},
	},
}
</script>

<style scoped>
.hwp-viewer {
	position: absolute;
	top: 0;
	width: 100%;
	/* The viewer keeps a header sized gap below its content area.
	 * Like the PDF viewer, extend into it to use the whole screen. */
	height: calc(100% + var(--header-height, 50px));
	overflow: hidden;
	cursor: default;
	background-color: var(--color-background-dark);
}

.hwp-viewer__scroller {
	position: relative;
	width: 100%;
	height: 100%;
	overflow: auto;
	outline: none;
	overscroll-behavior: contain;
}

.hwp-viewer__pages {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 16px;
	width: max-content;
	min-width: 100%;
	box-sizing: border-box;
	/* Leave room for the floating toolbar above the first page */
	padding: calc(var(--default-clickable-area, 44px) + 24px) 16px 32px;
}

.hwp-viewer__page {
	position: relative;
	flex: none;
	overflow: hidden;
	background-color: #fff;
	box-shadow: 0 1px 4px rgba(0, 0, 0, .25);
}

.hwp-viewer__page :deep(.hwp-viewer__canvas) {
	display: block;
	width: 100%;
	height: 100%;
}

.hwp-viewer__page :deep(.hwp-viewer__page-error) {
	padding: 16px;
	color: #b00;
}

.hwp-viewer__toolbar {
	position: absolute;
	z-index: 1;
	top: 8px;
	inset-inline: 0;
	display: flex;
	align-items: center;
	gap: 2px;
	width: fit-content;
	max-width: calc(100% - 16px);
	margin-inline: auto;
	padding: 2px 6px;
	color: var(--color-main-text);
	border-radius: var(--border-radius-pill, 22px);
	background-color: var(--color-main-background);
	box-shadow: 0 0 8px var(--color-box-shadow, rgba(0, 0, 0, .3));
	white-space: nowrap;
}

.hwp-viewer__button {
	display: flex;
	align-items: center;
	justify-content: center;
	flex: none;
	width: var(--default-clickable-area, 44px);
	height: var(--default-clickable-area, 44px);
	min-height: 0;
	margin: 0;
	padding: 0;
	cursor: pointer;
	color: inherit;
	border: none;
	border-radius: 50%;
	background: transparent;
}

.hwp-viewer__button:hover:not(:disabled),
.hwp-viewer__button:focus-visible {
	background-color: var(--color-background-hover);
}

.hwp-viewer__button:disabled {
	cursor: default;
	opacity: .4;
}

.hwp-viewer__button svg,
.hwp-viewer__status-icon {
	width: 20px;
	height: 20px;
	fill: currentColor;
}

.hwp-viewer__page-indicator {
	display: flex;
	align-items: center;
	gap: 4px;
	padding: 0 4px;
	font-variant-numeric: tabular-nums;
}

.hwp-viewer__page-input {
	width: 4ch;
	min-width: 0;
	height: 32px;
	min-height: 0;
	margin: 0;
	padding: 0 4px;
	text-align: center;
}

.hwp-viewer__separator {
	width: 1px;
	height: 24px;
	margin: 0 4px;
	background-color: var(--color-border);
}

.hwp-viewer__zoom-label {
	min-width: 5ch;
	text-align: center;
	font-variant-numeric: tabular-nums;
}

.hwp-viewer__status {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 12px;
	width: min(420px, calc(100% - 32px));
	height: fit-content;
	margin: auto;
	padding: 24px;
	box-sizing: border-box;
	text-align: center;
	color: var(--color-main-text);
	border-radius: var(--border-radius-large, 10px);
	background-color: var(--color-main-background);
	box-shadow: 0 0 8px var(--color-box-shadow, rgba(0, 0, 0, .3));
}

.hwp-viewer__status-icon {
	width: 40px;
	height: 40px;
	opacity: .7;
}

.hwp-viewer__password input[type='password'] {
	width: 100%;
}

.hwp-viewer__error-text {
	color: var(--color-error-text, var(--color-error));
}

.hwp-viewer__error-detail {
	max-height: 8em;
	overflow: auto;
	color: var(--color-text-maxcontrast);
	font-size: .9em;
	overflow-wrap: anywhere;
}

@media (max-width: 512px) {
	.hwp-viewer__separator,
	.hwp-viewer__zoom-label {
		display: none;
	}
}
</style>
