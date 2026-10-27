<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

// Unit tests run without a Nextcloud server: the public API (OCP) comes
// from the nextcloud/ocp package installed by composer.
require_once __DIR__ . '/../vendor/autoload.php';
require_once __DIR__ . '/stubs/viewer.php';
