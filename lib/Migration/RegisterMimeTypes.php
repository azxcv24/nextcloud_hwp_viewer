<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Migration;

use OCA\HwpViewerApp\MimeType\MimeTypeRegistrar;
use OCP\Migration\IOutput;
use OCP\Migration\IRepairStep;

/**
 * Runs on install and update: registers the .hwp / .hwpx MIME types.
 */
final class RegisterMimeTypes implements IRepairStep {
	public function __construct(
		private MimeTypeRegistrar $registrar,
	) {
	}

	#[\Override]
	public function getName(): string {
		return 'Register HWP/HWPX MIME types';
	}

	#[\Override]
	public function run(IOutput $output): void {
		$this->registrar->register($output);
	}
}
