<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

// Static analysis only: the parts of Nextcloud's private \OC class we use.

class OC {
	/** @var string */
	public static $configDir;

	/** @var string */
	public static $SERVERROOT;
}
