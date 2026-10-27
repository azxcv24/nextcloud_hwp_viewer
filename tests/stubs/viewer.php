<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

// Minimal stand-in for the event of the Viewer app, which is not part of OCP.

namespace OCA\Viewer\Event;

use OCP\EventDispatcher\Event;

if (!class_exists(LoadViewer::class)) {
	final class LoadViewer extends Event {
	}
}
