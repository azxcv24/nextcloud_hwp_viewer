<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\AppInfo;

use OCA\HwpViewerApp\Listener\BeforeTemplateRenderedListener;
use OCA\HwpViewerApp\Listener\CspListener;
use OCA\HwpViewerApp\Listener\LoadViewerListener;
use OCA\HwpViewerApp\Preview\HwpPreviewProvider;
use OCA\HwpViewerApp\Service\ViewerPageState;
use OCA\Viewer\Event\LoadViewer;
use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCP\AppFramework\Http\Events\BeforeTemplateRenderedEvent;
use OCP\Security\CSP\AddContentSecurityPolicyEvent;

class Application extends App implements IBootstrap {
	public const APP_ID = 'hwpviewerapp';

	public function __construct() {
		parent::__construct(self::APP_ID);
	}

	#[\Override]
	public function register(IRegistrationContext $context): void {
		// One instance per request, shared by the listeners below.
		$context->registerService(ViewerPageState::class, static fn () => new ViewerPageState(), true);

		// Nextcloud 31 to 35: the Viewer app fires this on every page that can
		// open files (Files, public share links, Talk, ...).
		$context->registerEventListener(LoadViewer::class, LoadViewerListener::class);
		// Nextcloud 36 and newer
		$context->registerEventListener(BeforeTemplateRenderedEvent::class, BeforeTemplateRenderedListener::class);
		$context->registerEventListener(AddContentSecurityPolicyEvent::class, CspListener::class);

		$context->registerPreviewProvider(HwpPreviewProvider::class, HwpPreviewProvider::MIME_REGEX);
	}

	#[\Override]
	public function boot(IBootContext $context): void {
	}
}
