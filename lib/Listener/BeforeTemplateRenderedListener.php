<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Listener;

use OCA\HwpViewerApp\AppInfo\Application;
use OCA\HwpViewerApp\Service\ViewerPageState;
use OCP\AppFramework\Http\Events\BeforeTemplateRenderedEvent;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\ServerVersion;
use OCP\Util;

/**
 * From Nextcloud 36 on, files can be opened from every page and the viewer no
 * longer announces itself with an event. Registers our handler on those pages.
 *
 * @template-implements IEventListener<Event>
 */
final class BeforeTemplateRenderedListener implements IEventListener {
	/** First version with the viewer in the server itself */
	private const FIRST_VERSION = 36;

	private const PAGES_WITH_FILES = [
		TemplateResponse::RENDER_AS_USER,
		TemplateResponse::RENDER_AS_PUBLIC,
	];

	public function __construct(
		private ViewerPageState $pageState,
		private ServerVersion $serverVersion,
	) {
	}

	#[\Override]
	public function handle(Event $event): void {
		if (!$event instanceof BeforeTemplateRenderedEvent
			|| $this->serverVersion->getMajorVersion() < self::FIRST_VERSION
			|| !in_array($event->getResponse()->getRenderAs(), self::PAGES_WITH_FILES, true)) {
			return;
		}

		// The viewer reads the list of handlers when the first file is opened.
		Util::addInitScript(Application::APP_ID, Application::APP_ID . '-init');
		$this->pageState->markViewerLoaded();
	}
}
