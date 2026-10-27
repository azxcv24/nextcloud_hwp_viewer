<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Listener;

use OCA\HwpViewerApp\AppInfo\Application;
use OCA\HwpViewerApp\Service\ViewerPageState;
use OCA\Viewer\Event\LoadViewer;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

/**
 * Adds our viewer handler script to every page that loads the Viewer app.
 *
 * @template-implements IEventListener<Event>
 */
final class LoadViewerListener implements IEventListener {
	public function __construct(
		private ViewerPageState $pageState,
	) {
	}

	#[\Override]
	public function handle(Event $event): void {
		if (!$event instanceof LoadViewer) {
			return;
		}

		// Load after the viewer so that OCA.Viewer exists when we register.
		Util::addScript(Application::APP_ID, Application::APP_ID . '-main', 'viewer');
		$this->pageState->markViewerLoaded();
	}
}
