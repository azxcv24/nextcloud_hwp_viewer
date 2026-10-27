<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Migration;

use OCA\HwpViewerApp\MimeType\MimeTypeRegistrar;
use OCP\Migration\IOutput;
use OCP\Migration\IRepairStep;

/**
 * Runs on uninstall: removes the MIME types this app registered.
 */
final class UnregisterMimeTypes implements IRepairStep {
	public function __construct(
		private MimeTypeRegistrar $registrar,
	) {
	}

	#[\Override]
	public function getName(): string {
		return 'Unregister HWP/HWPX MIME types';
	}

	#[\Override]
	public function run(IOutput $output): void {
		$this->registrar->unregister($output);
	}
}
