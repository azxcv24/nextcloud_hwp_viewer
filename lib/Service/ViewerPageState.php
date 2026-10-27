<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Service;

/**
 * Remembers whether the current request renders a page that loads our viewer
 * script, so the WebAssembly CSP exception is only added to those pages.
 */
final class ViewerPageState {
	private bool $viewerLoaded = false;

	public function markViewerLoaded(): void {
		$this->viewerLoaded = true;
	}

	public function isViewerLoaded(): bool {
		return $this->viewerLoaded;
	}
}
