<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Preview;

use OCP\Files\File;
use OCP\Files\FileInfo;
use OCP\IImage;
use OCP\Image;
use OCP\ITempManager;
use OCP\Preview\IProviderV2;
use Psr\Log\LoggerInterface;

/**
 * Thumbnails for the file list. They are made from the picture that Hangul
 * saves in the document, nothing is rendered on the server.
 */
final class HwpPreviewProvider implements IProviderV2 {
	/** The MIME types in src/mimes.js that can contain a picture */
	public const MIME_REGEX = '/^application\/(x-hwp|x-hwpx|hwp\+zip|haansofthwpx?|vnd\.hancom\.hwpx?)$/';

	/** Do not copy huge files from remote storage just for a thumbnail. */
	private const MAX_FILE_SIZE = 200 * 1024 * 1024;

	/** Programs that cannot draw the page save a picture of a single pixel. */
	private const MIN_IMAGE_SIZE = 32;

	public function __construct(
		private PreviewImageReader $reader,
		private ITempManager $tempManager,
		private LoggerInterface $logger,
	) {
	}

	#[\Override]
	public function getMimeType(): string {
		return self::MIME_REGEX;
	}

	#[\Override]
	public function isAvailable(FileInfo $file): bool {
		return $file->getSize() > 0 && $file->getSize() <= self::MAX_FILE_SIZE;
	}

	#[\Override]
	public function getThumbnail(File $file, int $maxX, int $maxY): ?IImage {
		$path = null;
		try {
			$path = $this->copyToLocalFile($file);
			$data = $path === null ? null : $this->reader->read($path);
			if ($data === null) {
				return null;
			}
			$image = new Image();
			$image->loadFromData($data);
			if (!$image->valid() || min($image->width(), $image->height()) < self::MIN_IMAGE_SIZE) {
				return null;
			}
			if ($this->isBlank($image)) {
				return null;
			}
			$image->scaleDownToFit($maxX, $maxY);
			return $image;
		} catch (\Throwable $e) {
			$this->logger->info('Could not create a thumbnail for an HWP document', ['exception' => $e, 'fileId' => $file->getId()]);
			return null;
		} finally {
			if ($path !== null) {
				@unlink($path);
			}
		}
	}

	/**
	 * Some programs save an empty page as picture. The file icon is more
	 * helpful than a white square then.
	 */
	private function isBlank(IImage $image): bool {
		$resource = $image->resource();
		if (!$resource instanceof \GdImage) {
			return false;
		}
		$size = 32;
		$small = imagecreatetruecolor($size, $size);
		if ($small === false) {
			return false;
		}
		imagecopyresampled($small, $resource, 0, 0, 0, 0, $size, $size, imagesx($resource), imagesy($resource));
		$first = imagecolorat($small, 0, 0);
		for ($x = 0; $x < $size; $x++) {
			for ($y = 0; $y < $size; $y++) {
				if (imagecolorat($small, $x, $y) !== $first) {
					return false;
				}
			}
		}
		return true;
	}

	/**
	 * The file may be on remote or encrypted storage, but we have to jump
	 * around in it.
	 */
	private function copyToLocalFile(File $file): ?string {
		$source = $file->fopen('rb');
		if (!is_resource($source)) {
			return null;
		}
		try {
			$path = $this->tempManager->getTemporaryFile('.hwp');
			if (!is_string($path)) {
				return null;
			}
			$target = fopen($path, 'wb');
			if ($target === false) {
				return null;
			}
			$copied = stream_copy_to_stream($source, $target);
			fclose($target);
			return $copied === false ? null : $path;
		} finally {
			fclose($source);
		}
	}
}
