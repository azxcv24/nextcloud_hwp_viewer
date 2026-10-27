<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Tests\Unit\Listener;

use OCA\HwpViewerApp\Listener\CspListener;
use OCA\HwpViewerApp\Service\ViewerPageState;
use OCP\AppFramework\Http\EmptyContentSecurityPolicy;
use OCP\EventDispatcher\Event;
use OCP\Security\CSP\AddContentSecurityPolicyEvent;
use PHPUnit\Framework\TestCase;

class CspListenerTest extends TestCase {
	public function testNoPolicyWithoutViewer(): void {
		$event = $this->createMock(AddContentSecurityPolicyEvent::class);
		$event->expects($this->never())->method('addPolicy');

		(new CspListener(new ViewerPageState()))->handle($event);
	}

	public function testAllowsWasmOnViewerPages(): void {
		$state = new ViewerPageState();
		$state->markViewerLoaded();

		$event = $this->createMock(AddContentSecurityPolicyEvent::class);
		$event->expects($this->once())
			->method('addPolicy')
			->with($this->callback(static function (EmptyContentSecurityPolicy $policy): bool {
				return str_contains($policy->buildPolicy(), "'wasm-unsafe-eval'");
			}));

		(new CspListener($state))->handle($event);
	}

	public function testIgnoresOtherEvents(): void {
		$state = new ViewerPageState();
		$state->markViewerLoaded();

		(new CspListener($state))->handle(new Event());
		$this->addToAssertionCount(1);
	}
}
