<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\MimeType;

/**
 * Pure helpers that add or remove our entries in Nextcloud's custom
 * `config/mimetypemapping.json` and `config/mimetypealiases.json` files.
 *
 * Entries an admin already defined are never overwritten or removed.
 */
final class MimeTypeConfig {
	/**
	 * Extension => MIME type registered by this app.
	 * Keep in sync with HWP_MIMES in src/mimes.js.
	 */
	public const MAPPINGS = [
		'hwp' => 'application/x-hwp',
		'hwpx' => 'application/hwp+zip',
		// Templates, the same format as .hwp
		'hwt' => 'application/x-hwp',
		// The XML format of Hangul
		'hml' => 'application/vnd.hancom.hwpml',
	];

	/** Existing core icon used for HWP files in the file list. */
	public const ICON_ALIAS = 'x-office/document';

	/** What Nextcloud uses for unknown extensions. */
	public const FALLBACK_MIME = 'application/octet-stream';

	/**
	 * @param array<array-key, mixed> $mapping content of mimetypemapping.json
	 * @return array<array-key, mixed>
	 */
	public static function addMappings(array $mapping): array {
		foreach (self::MAPPINGS as $extension => $mime) {
			if (!array_key_exists($extension, $mapping)) {
				$mapping[$extension] = [$mime];
			}
		}
		return $mapping;
	}

	/**
	 * @param array<array-key, mixed> $mapping content of mimetypemapping.json
	 * @return array<array-key, mixed>
	 */
	public static function removeMappings(array $mapping): array {
		foreach (self::MAPPINGS as $extension => $mime) {
			if (array_key_exists($extension, $mapping) && $mapping[$extension] === [$mime]) {
				unset($mapping[$extension]);
			}
		}
		return $mapping;
	}

	/**
	 * The MIME type each of our extensions resolves to, honouring mappings
	 * the admin may have set up before this app was installed.
	 *
	 * @param array<array-key, mixed> $mapping content of mimetypemapping.json
	 * @return array<string, string> extension => MIME type
	 */
	public static function effectiveMimeTypes(array $mapping): array {
		$result = [];
		foreach (self::MAPPINGS as $extension => $mime) {
			$configured = $mapping[$extension] ?? null;
			if (is_array($configured) && isset($configured[0]) && is_string($configured[0]) && $configured[0] !== '') {
				$mime = $configured[0];
			}
			$result[$extension] = $mime;
		}
		return $result;
	}

	/**
	 * @param array<array-key, mixed> $aliases content of mimetypealiases.json
	 * @param array<string, string> $mimeTypes extension => MIME type
	 * @param array<array-key, mixed> $defaultAliases content of mimetypealiases.dist.json
	 * @return array<array-key, mixed>
	 */
	public static function addAliases(array $aliases, array $mimeTypes, array $defaultAliases = []): array {
		foreach ($mimeTypes as $mime) {
			if (!array_key_exists($mime, $aliases) && !array_key_exists($mime, $defaultAliases)) {
				$aliases[$mime] = self::ICON_ALIAS;
			}
		}
		return $aliases;
	}

	/**
	 * @param array<array-key, mixed> $aliases content of mimetypealiases.json
	 * @return array<array-key, mixed>
	 */
	public static function removeAliases(array $aliases): array {
		foreach (self::MAPPINGS as $mime) {
			if (array_key_exists($mime, $aliases) && $aliases[$mime] === self::ICON_ALIAS) {
				unset($aliases[$mime]);
			}
		}
		return $aliases;
	}
}
