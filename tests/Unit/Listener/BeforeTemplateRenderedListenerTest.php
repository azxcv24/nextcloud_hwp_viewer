<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Tests\Unit\Listener;

use OCA\HwpViewerApp\Listener\BeforeTemplateRenderedListener;
use OCA\HwpViewerApp\Service\ViewerPageState;
use OCP\AppFramework\Http\Events\BeforeTemplateRenderedEvent;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\EventDispatcher\Event;
use OCP\ServerVersion;
use PHPUnit\Framework\TestCase;

/**
 * Pages that must not get our script. The other case needs a real server and
 * is part of the E2E tests.
 */
class BeforeTemplateRenderedListenerTest extends TestCase {
	private function isLoaded(int $version, Event $event): bool {
		$serverVersion = $this->createMock(ServerVersion::class);
		$serverVersion->method('getMajorVersion')->willReturn($version);
		$state = new ViewerPageState();
		(new BeforeTemplateRenderedListener($state, $serverVersion))->handle($event);
		return $state->isViewerLoaded();
	}

	public function testOlderVersionsUseTheEventOfTheViewer(): void {
		$page = new BeforeTemplateRenderedEvent(true, new TemplateResponse('files', 'index'));
		$this->assertFalse($this->isLoaded(35, $page));
	}

	public function testNotOnLoginAndErrorPages(): void {
		foreach ([TemplateResponse::RENDER_AS_GUEST, TemplateResponse::RENDER_AS_ERROR, TemplateResponse::RENDER_AS_BLANK] as $renderAs) {
			$page = new BeforeTemplateRenderedEvent(false, new TemplateResponse('core', 'login', [], $renderAs));
			$this->assertFalse($this->isLoaded(36, $page), "rendered as '$renderAs'");
		}
	}

	public function testIgnoresOtherEvents(): void {
		$this->assertFalse($this->isLoaded(36, new Event()));
	}
}
