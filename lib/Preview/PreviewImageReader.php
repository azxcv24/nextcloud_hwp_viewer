<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Preview;

/**
 * Hangul stores a picture of the first page in every document it saves.
 * This class gets that picture out of HWP 5 and HWPX files.
 */
final class PreviewImageReader {
	public const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

	private const HWP_SIGNATURE = 'HWP Document File';
	/** Properties in the FileHeader stream of HWP 5 documents */
	private const HWP_FLAGS_OFFSET = 36;
	private const HWP_FLAG_PASSWORD = 1 << 1;
	private const HWP_FLAG_DRM = 1 << 4;
	private const HWP_FLAG_CERTIFICATE_DRM = 1 << 8 | 1 << 10;

	private const HWPX_IMAGES = ['Preview/PrvImage.png', 'Preview/PrvImage.jpg'];

	/** First bytes of the image formats in use */
	private const IMAGE_SIGNATURES = ["\x89PNG\r\n\x1A\n", 'GIF87a', 'GIF89a', "\xFF\xD8\xFF", 'BM'];

	/**
	 * @param string $path path of a local copy of the document
	 * @return string|null image file content, null when the document has no picture
	 *                     or is protected
	 */
	public function read(string $path): ?string {
		$file = @fopen($path, 'rb');
		if ($file === false) {
			return null;
		}
		try {
			$start = (string)fread($file, 4);
			$image = $start === "PK\x03\x04" ? $this->readHwpx($path) : $this->readHwp($file);
		} catch (InvalidDocumentException) {
			return null;
		} finally {
			fclose($file);
		}
		return $image !== null && $this->isImage($image) ? $image : null;
	}

	/**
	 * @param resource $file
	 * @throws InvalidDocumentException
	 */
	private function readHwp($file): ?string {
		$document = new CompoundFile($file);
		$header = $document->getStream('FileHeader', 4096);
		if ($header === null) {
			return null;
		}
		if (strlen($header) < self::HWP_FLAGS_OFFSET + 4 || !str_starts_with($header, self::HWP_SIGNATURE)) {
			return null;
		}
		/** @var array{1: int} $flags */
		$flags = unpack('V', $header, self::HWP_FLAGS_OFFSET);
		if (($flags[1] & (self::HWP_FLAG_PASSWORD | self::HWP_FLAG_DRM | self::HWP_FLAG_CERTIFICATE_DRM)) !== 0) {
			// Never show the content of a protected document in the file list.
			return null;
		}
		return $document->getStream('PrvImage', self::MAX_IMAGE_SIZE);
	}

	private function readHwpx(string $path): ?string {
		$archive = new \ZipArchive();
		if ($archive->open($path, \ZipArchive::RDONLY) !== true) {
			return null;
		}
		try {
			$manifest = $archive->getFromName('META-INF/manifest.xml', 1024 * 1024);
			if ($manifest !== false && str_contains($manifest, 'encryption-data')) {
				return null;
			}
			foreach (self::HWPX_IMAGES as $name) {
				$info = $archive->statName($name);
				if ($info === false || $info['size'] === 0 || $info['size'] > self::MAX_IMAGE_SIZE) {
					continue;
				}
				$image = $archive->getFromName($name, self::MAX_IMAGE_SIZE);
				if ($image !== false) {
					return $image;
				}
			}
			return null;
		} finally {
			$archive->close();
		}
	}

	private function isImage(string $data): bool {
		foreach (self::IMAGE_SIGNATURES as $signature) {
			if (str_starts_with($data, $signature)) {
				return true;
			}
		}
		return false;
	}
}
