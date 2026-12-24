<!--
  - SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<div class="hwp-viewer" :class="{ 'hwp-viewer--restricted': restricted }">
		<!-- The keys keep Vue from reusing one element for another: listeners
		     are attached to the scroller when it is mounted. -->
		<div v-if="pages.length > 0"
			key="toolbar"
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
				class="hwp-viewer__button hwp-viewer__button--fit"
				:title="t('hwpviewerapp', 'Fit to width')"
				:aria-label="t('hwpviewerapp', 'Fit to width')"
				@click="fitToWidth">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.fitWidth" /></svg>
			</button>
			<span class="hwp-viewer__separator" />
			<button type="button"
				class="hwp-viewer__button hwp-viewer__button--search"
				:title="t('hwpviewerapp', 'Search in document')"
				:aria-label="t('hwpviewerapp', 'Search in document')"
				:aria-expanded="searchOpen ? 'true' : 'false'"
				@click="toggleSearch">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.search" /></svg>
			</button>
			<button v-if="!restricted"
				type="button"
				class="hwp-viewer__button hwp-viewer__button--print"
				:disabled="printing"
				:title="t('hwpviewerapp', 'Print')"
				:aria-label="t('hwpviewerapp', 'Print')"
				@click="print">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.print" /></svg>
			</button>
		</div>

		<form v-if="searchOpen"
			key="search"
			class="hwp-viewer__search"
			role="search"
			@submit.prevent="nextMatch(1)"
			@keydown.esc.stop.prevent="closeSearch">
			<input ref="search"
				v-model="query"
				class="hwp-viewer__search-input"
				type="text"
				autocomplete="off"
				spellcheck="false"
				:placeholder="t('hwpviewerapp', 'Search in document')"
				:aria-label="t('hwpviewerapp', 'Search in document')"
				@input="onQueryInput"
				@keydown.enter.shift.prevent="nextMatch(-1)">
			<span class="hwp-viewer__search-count" role="status">{{ matchStatus }}</span>
			<button type="button"
				class="hwp-viewer__button"
				:disabled="matchCount === 0"
				:title="t('hwpviewerapp', 'Previous match')"
				:aria-label="t('hwpviewerapp', 'Previous match')"
				@click="nextMatch(-1)">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.up" /></svg>
			</button>
			<button type="submit"
				class="hwp-viewer__button"
				:disabled="matchCount === 0"
				:title="t('hwpviewerapp', 'Next match')"
				:aria-label="t('hwpviewerapp', 'Next match')">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.down" /></svg>
			</button>
			<button type="button"
				class="hwp-viewer__button"
				:title="t('hwpviewerapp', 'Close search')"
				:aria-label="t('hwpviewerapp', 'Close search')"
				@click="closeSearch">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons.close" /></svg>
			</button>
		</form>

		<div key="scroller"
			ref="scroller"
			class="hwp-viewer__scroller"
			tabindex="0"
			@scroll.passive="onScroll"
			@mousedown="onMouseDown"
			@copy="onCopy"
			@keydown="onKeydown">
			<div ref="pages" class="hwp-viewer__pages" :style="{ '--hwp-viewer-zoom': zoom }">
				<div v-for="page in pages"
					:key="page.index"
					class="hwp-viewer__page"
					:data-page="page.index"
					:style="pageStyle(page)"
					role="group"
					:aria-label="t('hwpviewerapp', 'Page {page}', { page: page.index + 1 })" />
			</div>
		</div>

		<div v-if="loading" class="hwp-viewer__status">
			<span class="icon-loading" />
			<p>{{ t('hwpviewerapp', 'Loading document …') }}</p>
		</div>

		<div v-else-if="printing" class="hwp-viewer__status hwp-viewer__printing" role="status">
			<span class="icon-loading" />
			<p>{{ t('hwpviewerapp', 'Preparing to print: page {page} of {total}', { page: printedPages, total: pages.length }) }}</p>
			<button type="button" @click="cancelPrint">
				{{ t('hwpviewerapp', 'Cancel') }}
			</button>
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
	mdiChevronDown,
	mdiChevronLeft,
	mdiChevronRight,
	mdiChevronUp,
	mdiClose,
	mdiLockOutline,
	mdiMagnify,
	mdiMagnifyMinusOutline,
	mdiMagnifyPlusOutline,
	mdiPrinterOutline,
} from '@mdi/js'
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'

import { createAccessibleText } from '../services/accessibleText.js'
import { isPasswordRequired, isWrongPassword } from '../services/errors.js'
import { DocumentLinks } from '../services/links.js'
import { DocumentText, textRects } from '../services/pageText.js'
import { isDownloadHidden } from '../services/permissions.js'
import { printPages } from '../services/print.js'
import { createHighlightLayer, createLinkLayer, createTextLayer, selectedText } from '../services/textLayer.js'

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4]
// Space between pages, in CSS pixels. Keep in sync with the stylesheet.
const PAGE_GAP = 16
// Browsers refuse to draw very large canvases; stay well below their limits.
const MAX_CANVAS_PIXELS = 16 * 1024 * 1024
// Wait for a pause in typing before searching.
const SEARCH_DELAY_MS = 200

let instanceCounter = 0

/**
 * Load the renderer on first use, so that the 30 MB WebAssembly file is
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
			searchOpen: false,
			searching: false,
			query: '',
			matchCount: 0,
			// Position of the current match, starting at 1
			matchPosition: 0,
			printing: false,
			printedPages: 0,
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
				search: mdiMagnify,
				print: mdiPrinterOutline,
				up: mdiChevronUp,
				down: mdiChevronDown,
				close: mdiClose,
			},
		}
	},

	computed: {
		zoomPercent() {
			return Math.round(this.zoom * 100)
		},

		/**
		 * The share hides downloads: no copying and printing.
		 */
		restricted() {
			// Up to Nextcloud 35 the Viewer provides fileList and fileid,
			// from Nextcloud 36 we get the node itself.
			return isDownloadHidden(this.node ?? this.fileList?.find((file) => file.fileid === this.fileid))
		},

		matchStatus() {
			if (this.query === '') {
				return ''
			}
			if (this.matchCount === 0) {
				return this.searching ? '…' : t('hwpviewerapp', 'No results')
			}
			return `${this.matchPosition} / ${this.matchCount}`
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
		this.text = null
		this.links = null
		this.matches = []
		this.zoomAnchor = null
		this.pinch = null
		this.searchTimer = null
		this.searchAbort = null
		this.printAbort = null
		this.removePrintFrame = null
		// 'auto': fit to width but never above 100%, 'fit': fit to width, 'manual'
		this.zoomMode = 'auto'
		this.loadStarted = false
		this.isDestroyed = false
	},

	mounted() {
		this.$refs.scroller.addEventListener('wheel', this.onWheel, { passive: false })
		this.$refs.scroller.addEventListener('touchstart', this.onTouchStart, { passive: true })
		this.$refs.scroller.addEventListener('touchmove', this.onTouchMove, { passive: false })
		this.$refs.scroller.addEventListener('touchend', this.onTouchEnd)
		this.$refs.scroller.addEventListener('touchcancel', this.onTouchEnd)
		window.addEventListener('resize', this.onResize)
		// Before the shortcuts of Nextcloud and the browser
		window.addEventListener('keydown', this.onWindowKeydown, { capture: true })
		document.addEventListener('mouseup', this.onMouseUp)
		if (this.active) {
			this.load()
		}
	},

	beforeDestroy() {
		this.isDestroyed = true
		this.$refs.scroller?.removeEventListener('wheel', this.onWheel)
		this.$refs.scroller?.removeEventListener('touchstart', this.onTouchStart)
		this.$refs.scroller?.removeEventListener('touchmove', this.onTouchMove)
		this.$refs.scroller?.removeEventListener('touchend', this.onTouchEnd)
		this.$refs.scroller?.removeEventListener('touchcancel', this.onTouchEnd)
		window.removeEventListener('resize', this.onResize)
		window.removeEventListener('keydown', this.onWindowKeydown, { capture: true })
		document.removeEventListener('mouseup', this.onMouseUp)
		this.observer?.disconnect()
		cancelAnimationFrame(this.renderFrame)
		cancelAnimationFrame(this.scrollFrame)
		clearTimeout(this.resizeTimer)
		clearTimeout(this.searchTimer)
		this.searchAbort?.abort()
		this.printAbort?.abort()
		this.removePrintFrame?.()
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
				// The server refuses downloads of files shared without download permission
				const message = download.reason?.response?.status === 403
					? t('hwpviewerapp', 'This file cannot be shown because its owner does not allow downloading it.')
					: t('hwpviewerapp', 'Could not download the file.')
				this.showError(message, download.reason?.message, download.reason)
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
				const pages = JSON.parse(doc.getAllPageInfo())
					.map(({ width, height }, index) => ({ index, width, height }))
				if (pages.length === 0) {
					throw new Error('The document has no pages')
				}
				this.pages = pages
				this.text = new DocumentText(doc, pages.length)
				this.links = new DocumentLinks(doc)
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
			this.$emit('loaded')
			// Provided by the Viewer app up to Nextcloud 35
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
			this.text = null
			this.links = null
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
					this.clearPage(index, entry.target)
				}
			}
			this.scheduleRender()
		},

		/**
		 * Free the canvas memory of a page that scrolled away. Its text stays
		 * as long as it is part of a selection that spans several pages.
		 *
		 * @param {number} index page index
		 * @param {HTMLElement} element page element
		 */
		clearPage(index, element) {
			const selection = document.getSelection()
			const selected = selection && !selection.isCollapsed && selection.containsNode(element, true)
			element.querySelectorAll(selected ? ':scope > :not(.hwp-viewer__text)' : ':scope > *').forEach((child) => {
				if (child instanceof HTMLCanvasElement) {
					this.releaseCanvas(child)
				}
				child.remove()
			})
			this.renderedScale.delete(index)
		},

		releaseCanvas(canvas) {
			// Safari keeps the memory of removed canvases for a while
			canvas.width = 0
			canvas.height = 0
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
			// See accessibleText.js for the content for screen readers.
			canvas.setAttribute('aria-hidden', 'true')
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
			const previous = element.querySelector('.hwp-viewer__canvas')
			if (previous) {
				// Only the zoom changed. The layers scale with it.
				previous.replaceWith(canvas)
				this.releaseCanvas(previous)
				return
			}
			// The text may still be there, see clearPage()
			const textLayer = element.querySelector('.hwp-viewer__text')
			element.prepend(canvas, createAccessibleText(this.text.page(index), this.text.pictures(index)))
			if (!textLayer) {
				element.append(createTextLayer(page, this.text.page(index)))
			}
			const links = this.links.onPage(this.text.page(index))
			if (links.length > 0) {
				element.append(createLinkLayer(page, links, this.goToBookmark))
			}
			this.updateHighlights(index)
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
			return Math.round(Math.min(wanted, this.scaleLimit(page)) * 1000) / 1000
		},

		scaleLimit(page) {
			return Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, page.width * page.height))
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

		/**
		 * @param {number} position vertical position in the scrolled content
		 * @return {HTMLElement} the page there, or the next one
		 */
		pageAt(position) {
			let low = 0
			let high = this.pages.length - 1
			while (low < high) {
				const middle = (low + high) >> 1
				const element = this.pageElement(middle)
				if (element.offsetTop + element.offsetHeight + PAGE_GAP / 2 >= position) {
					high = middle
				} else {
					low = middle + 1
				}
			}
			return this.pageElement(low)
		},

		updateCurrentPage() {
			const scroller = this.$refs.scroller
			if (!scroller || this.pages.length === 0) {
				return
			}
			// The page that covers the upper third of the view is "current".
			const page = this.pageAt(scroller.scrollTop + scroller.clientHeight / 3)
			this.currentPage = Number(page.dataset.page) + 1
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

		/**
		 * @param {string} name name of a bookmark in the document
		 */
		goToBookmark(name) {
			const target = this.links?.findBookmark(name)
			const element = target ? this.pageElement(target.page) : null
			if (!element) {
				return
			}
			const paragraph = this.text.page(target.page).find(({ place }) => place === target.place)
			const firstPage = this.pageElement(0)
			// Leave some space above, the toolbar covers the top
			const top = paragraph ? Math.max(0, paragraph.runs[0].y - 24) * this.zoom : 0
			this.$refs.scroller.scrollTop = element.offsetTop + top - (firstPage?.offsetTop ?? 0)
			this.$refs.scroller.focus({ preventScroll: true })
		},

		onPageInput(event) {
			const value = parseInt(event.target.value, 10)
			if (!Number.isNaN(value)) {
				this.goToPage(value)
			}
			event.target.value = this.currentPage
		},

		onKeydown(event) {
			if (event.target.tagName === 'INPUT' || event.altKey) {
				return
			}
			if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
				event.preventDefault()
				this.selectAll()
				return
			}
			if (event.metaKey) {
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

		/**
		 * Shortcuts that work wherever the focus is, as long as this file is shown.
		 *
		 * @param {KeyboardEvent} event the event
		 */
		onWindowKeydown(event) {
			if (!this.active || this.pages.length === 0 || event.altKey) {
				return
			}
			const key = event.key.toLowerCase()
			const command = event.ctrlKey || event.metaKey
			if (command && key === 'f' && !event.shiftKey) {
				this.openSearch()
			} else if (this.searchOpen && (key === 'f3' || (command && key === 'g'))) {
				this.nextMatch(event.shiftKey ? -1 : 1)
			} else if (command && key === 'p' && !event.shiftKey) {
				this.print()
			} else {
				return
			}
			event.preventDefault()
			event.stopPropagation()
		},

		// Text ---------------------------------------------------------------

		onMouseDown(event) {
			// A click on a link has to stay on the link
			if (event.button === 0 && !event.target.closest('.hwp-viewer__links')) {
				this.$refs.pages.classList.add('hwp-viewer__pages--selecting')
			}
		},

		onMouseUp() {
			this.$refs.pages?.classList.remove('hwp-viewer__pages--selecting')
		},

		onCopy(event) {
			const selection = document.getSelection()
			if (event.target.tagName === 'INPUT' || !selection || selection.isCollapsed || !this.text) {
				return
			}
			event.preventDefault()
			if (this.restricted) {
				return
			}
			// "Select all" also means the pages that are not drawn right now.
			const range = selection.getRangeAt(0)
			const everything = range.startContainer === this.$refs.pages && range.endContainer === this.$refs.pages
			event.clipboardData.setData('text/plain', everything ? this.text.allText() : selectedText(this.$refs.pages, selection))
		},

		selectAll() {
			if (!this.restricted) {
				document.getSelection()?.selectAllChildren(this.$refs.pages)
			}
		},

		// Search -------------------------------------------------------------

		toggleSearch() {
			if (this.searchOpen) {
				this.closeSearch()
			} else {
				this.openSearch()
			}
		},

		openSearch() {
			const selected = this.restricted ? '' : selectedText(this.$refs.pages, document.getSelection())
			this.searchOpen = true
			if (selected !== '' && selected.length < 100 && !/[\n\t]/.test(selected)) {
				this.query = selected
			}
			this.$nextTick(() => {
				this.$refs.search?.focus()
				this.$refs.search?.select()
			})
			if (this.query !== '') {
				this.startSearch()
			}
		},

		closeSearch() {
			this.searchOpen = false
			this.clearSearch()
			this.$refs.scroller.focus({ preventScroll: true })
		},

		clearSearch() {
			clearTimeout(this.searchTimer)
			this.searchAbort?.abort()
			this.searchAbort = null
			this.searching = false
			this.matches = []
			this.matchCount = 0
			this.matchPosition = 0
			this.updateHighlights()
		},

		onQueryInput() {
			clearTimeout(this.searchTimer)
			this.searchTimer = setTimeout(this.startSearch, SEARCH_DELAY_MS)
		},

		async startSearch() {
			this.clearSearch()
			if (this.query.trim() === '' || !this.text) {
				return
			}
			const abort = new AbortController()
			this.searchAbort = abort
			this.searching = true
			// Start with the page the user is looking at.
			const startPage = this.currentPage - 1
			await this.text.search(this.query, {
				signal: abort.signal,
				onMatches: (matches) => {
					this.matches.push(...matches)
					this.matchCount = this.matches.length
					if (this.matchPosition === 0) {
						const index = this.matches.findIndex((match) => match.page >= startPage)
						if (index !== -1) {
							this.goToMatch(index)
						}
					}
					new Set(matches.map((match) => match.page)).forEach((page) => this.updateHighlights(page))
				},
			})
			if (abort.signal.aborted) {
				return
			}
			this.searching = false
			if (this.matchPosition === 0 && this.matches.length > 0) {
				this.goToMatch(0)
			}
		},

		/**
		 * @param {1|-1} direction forwards or backwards
		 */
		nextMatch(direction) {
			if (this.matches.length > 0) {
				this.goToMatch((this.matchPosition - 1 + direction + this.matches.length) % this.matches.length)
			}
		},

		goToMatch(index) {
			const previous = this.matches[this.matchPosition - 1]
			const match = this.matches[index]
			this.matchPosition = index + 1
			if (previous && previous.page !== match.page) {
				this.updateHighlights(previous.page)
			}
			this.updateHighlights(match.page)

			const scroller = this.$refs.scroller
			const element = this.pageElement(match.page)
			const [rect] = textRects(match.paragraph, match.start, match.end)
			if (!element || !rect) {
				return
			}
			const top = element.offsetTop + rect.y * this.zoom
			const left = element.offsetLeft + rect.x * this.zoom
			// Leave it alone when it is already in view, below the search bar.
			const margin = 120
			if (top < scroller.scrollTop + margin || top + rect.height * this.zoom > scroller.scrollTop + scroller.clientHeight - margin / 2) {
				scroller.scrollTop = top - scroller.clientHeight / 3
			}
			if (left < scroller.scrollLeft || left + rect.width * this.zoom > scroller.scrollLeft + scroller.clientWidth) {
				scroller.scrollLeft = left - scroller.clientWidth / 3
			}
		},

		/**
		 * Mark the matches on one page, or on all pages that are drawn.
		 *
		 * @param {number} [index] page index
		 */
		updateHighlights(index) {
			if (index === undefined) {
				[...this.renderedScale.keys()].forEach((page) => this.updateHighlights(page))
				return
			}
			const element = this.pageElement(index)
			element?.querySelector('.hwp-viewer__highlights')?.remove()
			if (!element?.querySelector('.hwp-viewer__canvas')) {
				return
			}
			const matches = this.matches.filter((match) => match.page === index)
			if (matches.length > 0) {
				element.append(createHighlightLayer(this.pages[index], matches, this.matches[this.matchPosition - 1] ?? null))
			}
		},

		// Print --------------------------------------------------------------

		async print() {
			if (this.printing || this.restricted || !this.doc) {
				return
			}
			this.removePrintFrame?.()
			this.removePrintFrame = null
			this.printing = true
			this.printedPages = 0
			const abort = new AbortController()
			this.printAbort = abort
			try {
				this.removePrintFrame = await printPages({
					pages: this.pages,
					renderPage: (index, canvas, scale) => {
						const page = this.pages[index]
						this.doc.renderPageToCanvas(index, canvas, Math.min(scale, this.scaleLimit(page)))
					},
					title: this.basename,
					signal: abort.signal,
					onProgress: (count) => {
						this.printedPages = count
					},
				})
			} catch (error) {
				console.error('[hwpviewerapp] Could not print', error)
				this.showPrintError()
			} finally {
				this.printing = false
				this.printAbort = null
				if (!this.isDestroyed) {
					this.$refs.scroller.focus({ preventScroll: true })
				}
			}
		},

		cancelPrint() {
			this.printAbort?.abort()
		},

		showPrintError() {
			window.OCP?.Toast?.error?.(t('hwpviewerapp', 'The document could not be printed.'))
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
			// Keep the part of the document under the pointer in place. Without
			// a pointer that is the middle, or the top when nothing is scrolled.
			const view = scroller.getBoundingClientRect()
			const anchor = this.zoomAnchor ?? {
				x: view.left + scroller.clientWidth / 2,
				y: view.top + (scroller.scrollTop < this.pageElement(0).offsetTop ? 0 : scroller.clientHeight / 2),
			}
			this.zoomAnchor = null
			const page = this.pageAt(anchor.y - view.top + scroller.scrollTop)
			const before = page.getBoundingClientRect()
			const horizontal = (anchor.x - before.left) / before.width
			const vertical = (anchor.y - before.top) / before.height
			this.$nextTick(() => {
				const after = page.getBoundingClientRect()
				scroller.scrollLeft += after.left + horizontal * after.width - (anchor.toX ?? anchor.x)
				scroller.scrollTop += after.top + vertical * after.height - (anchor.toY ?? anchor.y)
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
				this.zoomAnchor = { x: event.clientX, y: event.clientY }
				if (this.wheelDelta < 0) {
					this.zoomIn()
				} else {
					this.zoomOut()
				}
				this.wheelDelta = 0
			}
		},

		/**
		 * @param {TouchList} touches exactly two fingers
		 * @return {{x: number, y: number, distance: number}} middle and distance
		 */
		measureTouches([first, second]) {
			return {
				x: (first.clientX + second.clientX) / 2,
				y: (first.clientY + second.clientY) / 2,
				distance: Math.max(1, Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)),
			}
		},

		onTouchStart(event) {
			if (event.touches.length !== 2 || this.pages.length === 0) {
				return
			}
			const start = this.measureTouches(event.touches)
			const content = this.$refs.pages.getBoundingClientRect()
			this.pinch = { start, end: start, zoom: this.zoom }
			// Only stretch what is on the screen while the fingers move, the
			// pages are drawn again at the end.
			this.$refs.pages.style.transformOrigin = `${start.x - content.left}px ${start.y - content.top}px`
		},

		onTouchMove(event) {
			if (!this.pinch || event.touches.length !== 2) {
				return
			}
			event.preventDefault()
			const { start } = this.pinch
			const end = this.measureTouches(event.touches)
			this.pinch.end = end
			this.pinch.zoom = Math.min(Math.max(this.zoom * end.distance / start.distance, this.minZoom), this.maxZoom)
			this.$refs.pages.style.transform = `translate(${end.x - start.x}px, ${end.y - start.y}px) scale(${this.pinch.zoom / this.zoom})`
		},

		onTouchEnd() {
			if (!this.pinch) {
				return
			}
			const { start, end, zoom } = this.pinch
			this.pinch = null
			this.$refs.pages.style.transform = ''
			this.$refs.pages.style.transformOrigin = ''
			this.zoomAnchor = { x: start.x, y: start.y, toX: end.x, toY: end.y }
			this.setZoom(zoom)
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
	/* Two fingers zoom the document, not the whole page */
	touch-action: pan-x pan-y;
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

/* Layers are laid out at 100 % and scaled to the zoom of the page. */
.hwp-viewer__page :deep(.hwp-viewer__layer) {
	position: absolute;
	top: 0;
	/* stylelint-disable-next-line csstools/use-logical */
	left: 0;
	overflow: hidden;
	transform: scale(var(--hwp-viewer-zoom, 1));
	transform-origin: 0 0;
	/* The document decides where text goes, not the language of the user */
	direction: ltr;
}

.hwp-viewer__page :deep(.hwp-viewer__text) {
	text-align: start;
	line-height: 1;
	forced-color-adjust: none;
}

.hwp-viewer__page :deep(.hwp-viewer__paragraph) {
	margin: 0;
	padding: 0;
}

.hwp-viewer__page :deep(.hwp-viewer__paragraph span) {
	position: absolute;
	z-index: 1;
	color: transparent;
	font-family: sans-serif;
	font-weight: 400;
	letter-spacing: normal;
	white-space: pre;
	cursor: text;
	transform-origin: 0 0;
}

.hwp-viewer__page :deep(.hwp-viewer__paragraph ::selection) {
	color: transparent;
	background-color: rgba(0, 110, 255, .3);
}

.hwp-viewer__page :deep(.hwp-viewer__accessible) {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	user-select: none;
}

.hwp-viewer__page :deep(.hwp-viewer__text-end) {
	position: absolute;
	inset: 100% 0 0;
	cursor: default;
	user-select: none;
}

.hwp-viewer__pages--selecting :deep(.hwp-viewer__text-end) {
	top: 0;
}

.hwp-viewer--restricted :deep(.hwp-viewer__text) {
	user-select: none;
}

.hwp-viewer__page :deep(.hwp-viewer__links) {
	z-index: 2;
	pointer-events: none;
}

.hwp-viewer__page :deep(.hwp-viewer__links a) {
	position: absolute;
	outline: none;
}

.hwp-viewer__page :deep(.hwp-viewer__links span) {
	position: absolute;
	border-radius: 2px;
	pointer-events: auto;
}

.hwp-viewer__page :deep(.hwp-viewer__links a:hover span) {
	background-color: rgba(0, 110, 255, .12);
}

.hwp-viewer__page :deep(.hwp-viewer__links a:focus-visible span) {
	outline: 2px solid #006aa3;
	outline-offset: 1px;
}

/* Links must not get in the way of selecting the text around them */
.hwp-viewer__pages--selecting :deep(.hwp-viewer__links span) {
	pointer-events: none;
}

.hwp-viewer__page :deep(.hwp-viewer__highlights) {
	pointer-events: none;
	mix-blend-mode: multiply;
}

.hwp-viewer__page :deep(.hwp-viewer__match) {
	position: absolute;
	border-radius: 2px;
	background-color: #ffe45c;
}

.hwp-viewer__page :deep(.hwp-viewer__match--current) {
	background-color: #ff9a3c;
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

.hwp-viewer__search {
	position: absolute;
	z-index: 1;
	top: calc(var(--default-clickable-area, 44px) + 26px);
	inset-inline: 0;
	display: flex;
	align-items: center;
	gap: 2px;
	width: fit-content;
	max-width: calc(100% - 16px);
	margin-inline: auto;
	padding: 2px 6px 2px 10px;
	box-sizing: border-box;
	color: var(--color-main-text);
	border-radius: var(--border-radius-pill, 22px);
	background-color: var(--color-main-background);
	box-shadow: 0 0 8px var(--color-box-shadow, rgba(0, 0, 0, .3));
}

.hwp-viewer__search-input {
	width: 220px;
	min-width: 60px;
	flex: 0 1 auto;
	height: 32px;
	min-height: 0;
	margin: 0;
}

.hwp-viewer__search-count {
	min-width: 7ch;
	padding: 0 6px;
	text-align: center;
	color: var(--color-text-maxcontrast);
	white-space: nowrap;
	font-variant-numeric: tabular-nums;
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
	/* Documents always start fitted to the width of small screens */
	.hwp-viewer__button--fit,
	.hwp-viewer__separator,
	.hwp-viewer__zoom-label {
		display: none;
	}

	.hwp-viewer__button {
		width: min(var(--default-clickable-area, 44px), 40px);
	}
}

@media print {
	.hwp-viewer--restricted {
		display: none;
	}
}
</style>
