<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Tests\Unit\Preview;

use OCA\HwpViewerApp\Preview\HwpPreviewProvider;
use OCA\HwpViewerApp\Preview\PreviewImageReader;
use OCP\Files\File;
use OCP\ITempManager;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class HwpPreviewProviderTest extends TestCase {
	private function provider(?ITempManager $tempManager = null): HwpPreviewProvider {
		return new HwpPreviewProvider(
			new PreviewImageReader(),
			$tempManager ?? $this->createMock(ITempManager::class),
			$this->createMock(LoggerInterface::class),
		);
	}

	private function file(int $size): File {
		$file = $this->createMock(File::class);
		$file->method('getSize')->willReturn($size);
		return $file;
	}

	public function testMimeTypes(): void {
		$regex = $this->provider()->getMimeType();
		foreach (['application/x-hwp', 'application/hwp+zip', 'application/haansofthwp', 'application/haansofthwpx', 'application/vnd.hancom.hwp', 'application/vnd.hancom.hwpx', 'application/x-hwpx'] as $mime) {
			$this->assertMatchesRegularExpression($regex, $mime);
		}
		foreach (['application/pdf', 'application/zip', 'application/x-hwp-other', 'application/vnd.hancom.hwpml'] as $mime) {
			$this->assertDoesNotMatchRegularExpression($regex, $mime);
		}
	}

	public function testSkipsEmptyAndHugeFiles(): void {
		$this->assertFalse($this->provider()->isAvailable($this->file(0)));
		$this->assertTrue($this->provider()->isAvailable($this->file(100_000)));
		$this->assertFalse($this->provider()->isAvailable($this->file(1024 * 1024 * 1024)));
	}

	public function testRemovesTemporaryFile(): void {
		$path = (string)tempnam(sys_get_temp_dir(), 'hwpviewerapp');
		$tempManager = $this->createMock(ITempManager::class);
		$tempManager->method('getTemporaryFile')->willReturn($path);
		$file = $this->file(4);
		$source = fopen('php://memory', 'rb+');
		$this->assertNotFalse($source);
		fwrite($source, 'text');
		rewind($source);
		$file->method('fopen')->willReturn($source);

		$this->assertNull($this->provider($tempManager)->getThumbnail($file, 256, 256));
		$this->assertFileDoesNotExist($path);
	}

	public function testNoThumbnailWhenTheFileCannotBeRead(): void {
		$file = $this->file(4);
		$file->method('fopen')->willReturn(false);
		$this->assertNull($this->provider()->getThumbnail($file, 256, 256));
	}
}
