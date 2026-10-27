<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Listener;

use OCA\HwpViewerApp\Service\ViewerPageState;
use OCP\AppFramework\Http\EmptyContentSecurityPolicy;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Security\CSP\AddContentSecurityPolicyEvent;

/**
 * The HWP renderer is compiled to WebAssembly. Browsers only compile
 * WebAssembly when the page CSP allows 'wasm-unsafe-eval', so we add it,
 * but only on pages where our viewer script is loaded.
 *
 * @template-implements IEventListener<Event>
 */
final class CspListener implements IEventListener {
	public function __construct(
		private ViewerPageState $pageState,
	) {
	}

	#[\Override]
	public function handle(Event $event): void {
		if (!$event instanceof AddContentSecurityPolicyEvent) {
			return;
		}
		if (!$this->pageState->isViewerLoaded()) {
			return;
		}

		$policy = new EmptyContentSecurityPolicy();
		$policy->allowEvalWasm(true);
		$event->addPolicy($policy);
	}
}
