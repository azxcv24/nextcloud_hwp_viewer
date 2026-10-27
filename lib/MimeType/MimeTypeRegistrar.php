<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\MimeType;

use OCP\Files\IMimeTypeLoader;
use OCP\Migration\IOutput;
use Throwable;

/**
 * Teaches Nextcloud the .hwp / .hwpx extensions.
 *
 * Nextcloud has no public API for this, so we write the custom mapping files
 * in the config directory (like an admin would) and fix the MIME type of
 * files that are already stored (like `occ maintenance:mimetype:update-db`).
 * Every step only warns on failure, so installing the app never breaks.
 *
 * core/js/mimetypelist.js is deliberately left alone: rewriting it makes the
 * code integrity check fail on some Nextcloud releases. The file list gets
 * its icons from the server, and src/main.js adds the alias in the browser.
 */
final class MimeTypeRegistrar {
	private const MAPPING_FILE = 'mimetypemapping.json';
	private const ALIASES_FILE = 'mimetypealiases.json';

	public function __construct(
		private IMimeTypeLoader $mimeTypeLoader,
	) {
	}

	public function register(IOutput $output): void {
		$configDir = $this->getConfigDir();

		$mapping = $this->updateJsonFile(
			$configDir . self::MAPPING_FILE,
			static fn (array $data): array => MimeTypeConfig::addMappings($data),
			$output,
		);
		if ($mapping === null) {
			$output->warning('Could not register the HWP file types. Add them to ' . $configDir . self::MAPPING_FILE . ' manually, see the app README.');
			return;
		}

		$mimeTypes = MimeTypeConfig::effectiveMimeTypes($mapping);
		$defaultAliases = $this->readJsonFile($this->getServerRoot() . '/resources/config/mimetypealiases.dist.json') ?? [];
		$this->updateJsonFile(
			$configDir . self::ALIASES_FILE,
			static fn (array $data): array => MimeTypeConfig::addAliases($data, $mimeTypes, $defaultAliases),
			$output,
		);

		foreach ($mimeTypes as $extension => $mime) {
			$this->updateFilecache($extension, $mime, $output);
		}
	}

	public function unregister(IOutput $output): void {
		$configDir = $this->getConfigDir();

		$mapping = $this->updateJsonFile(
			$configDir . self::MAPPING_FILE,
			static fn (array $data): array => MimeTypeConfig::removeMappings($data),
			$output,
		);
		$this->updateJsonFile(
			$configDir . self::ALIASES_FILE,
			static fn (array $data): array => MimeTypeConfig::removeAliases($data),
			$output,
		);

		if ($mapping !== null) {
			foreach (array_keys(MimeTypeConfig::MAPPINGS) as $extension) {
				// Only reset extensions that no longer have any mapping.
				if (!array_key_exists($extension, $mapping)) {
					$this->updateFilecache($extension, MimeTypeConfig::FALLBACK_MIME, $output);
				}
			}
		}
	}

	/**
	 * Set the MIME type of already stored files with this extension.
	 */
	private function updateFilecache(string $extension, string $mime, IOutput $output): void {
		try {
			$mimeTypeId = $this->mimeTypeLoader->getId($mime);
			$updated = $this->mimeTypeLoader->updateFilecache($extension, $mimeTypeId);
			$output->info(sprintf('Set MIME type of %d existing .%s file(s) to %s', $updated, $extension, $mime));
		} catch (Throwable $e) {
			$output->warning(sprintf('Could not update existing .%s files: %s', $extension, $e->getMessage()));
		}
	}

	/**
	 * @param callable(array<array-key, mixed>): array<array-key, mixed> $change
	 * @return array<array-key, mixed>|null the new content, or null if the file could not be read or written
	 */
	private function updateJsonFile(string $path, callable $change, IOutput $output): ?array {
		$current = [];
		if (file_exists($path)) {
			$current = $this->readJsonFile($path);
			if ($current === null) {
				$output->warning($path . ' could not be read or is not valid JSON, leaving it untouched.');
				return null;
			}
		}

		$new = $change($current);
		if ($new === $current) {
			return $new;
		}

		$json = $new === []
			? '{}'
			: json_encode($new, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
		if ($json === false || @file_put_contents($path, $json . "\n", LOCK_EX) === false) {
			$output->warning('Could not write ' . $path);
			return null;
		}
		return $new;
	}

	/**
	 * @return array<array-key, mixed>|null null if missing or not a JSON object
	 */
	private function readJsonFile(string $path): ?array {
		if (!is_readable($path)) {
			return null;
		}
		$raw = file_get_contents($path);
		if ($raw === false) {
			return null;
		}
		if (trim($raw) === '') {
			return [];
		}
		$data = json_decode($raw, true);
		return is_array($data) ? $data : null;
	}

	/**
	 * Same directory Nextcloud reads the custom mapping files from.
	 */
	private function getConfigDir(): string {
		/** @psalm-suppress UndefinedClass */
		return rtrim(\OC::$configDir, '/') . '/';
	}

	private function getServerRoot(): string {
		/** @psalm-suppress UndefinedClass */
		return \OC::$SERVERROOT;
	}
}
