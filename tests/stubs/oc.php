<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

// Static analysis only: the parts of Nextcloud's private classes
// that we use or that the public API depends on.

namespace {
	class OC {
		/** @var string */
		public static $configDir;

		/** @var string */
		public static $SERVERROOT;
	}
}

namespace OC {
	/** Base class of the public OCP\Image */
	class Image {
		/**
		 * @param string $str
		 * @return \GdImage|false
		 */
		public function loadFromData($str) {
			return false;
		}

		public function valid(): bool {
			return false;
		}

		public function width(): int {
			return 0;
		}

		public function height(): int {
			return 0;
		}

		public function scaleDownToFit(int $maxWidth, int $maxHeight): bool {
			return false;
		}
	}
}
