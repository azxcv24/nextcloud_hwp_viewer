<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Tests\Unit\Preview;

use OCA\HwpViewerApp\Preview\CompoundFile;
use OCA\HwpViewerApp\Preview\InvalidDocumentException;
use OCA\HwpViewerApp\Preview\PreviewImageReader;
use PHPUnit\Framework\TestCase;

class PreviewImageReaderTest extends TestCase {
	private const HWP = __DIR__ . '/../../../demo/sample/sample.hwp';
	private const HWPX = __DIR__ . '/../../e2e/fixtures/sample.hwpx';
	private const PROTECTED_HWP = __DIR__ . '/../../e2e/fixtures/password.hwp';
	private const PNG = "\x89PNG\r\n\x1A\n";

	private PreviewImageReader $reader;
	/** @var list<string> */
	private array $files = [];

	protected function setUp(): void {
		$this->reader = new PreviewImageReader();
	}

	protected function tearDown(): void {
		array_map('unlink', $this->files);
	}

	private function write(string $content): string {
		$path = (string)tempnam(sys_get_temp_dir(), 'hwpviewerapp');
		$this->files[] = $path;
		file_put_contents($path, $content);
		return $path;
	}

	/**
	 * @param array<string, string> $entries
	 */
	private function writeArchive(array $entries): string {
		$path = $this->write('');
		$archive = new \ZipArchive();
		$archive->open($path, \ZipArchive::OVERWRITE);
		foreach ($entries as $name => $content) {
			$archive->addFromString($name, $content);
		}
		$archive->close();
		return $path;
	}

	public function testReadsPictureOfHwp(): void {
		$image = $this->reader->read(self::HWP);
		$this->assertNotNull($image);
		$this->assertStringStartsWith(self::PNG, $image);
		$this->assertNotFalse(getimagesizefromstring($image));
	}

	public function testReadsPictureOfHwpx(): void {
		$image = $this->reader->read(self::HWPX);
		$this->assertNotNull($image);
		$this->assertStringStartsWith(self::PNG, $image);
	}

	public function testNothingForProtectedHwp(): void {
		$this->assertNull($this->reader->read(self::PROTECTED_HWP));
	}

	public function testNothingForProtectedHwpEvenWithPicture(): void {
		$content = (string)file_get_contents(self::HWP);
		$flags = strpos($content, 'HWP Document File') + 36;
		foreach ([1 << 1, 1 << 4, 1 << 8, 1 << 10] as $flag) {
			$protected = substr_replace($content, pack('V', 1 | $flag), $flags, 4);
			$this->assertNull($this->reader->read($this->write($protected)), "flag $flag");
		}
	}

	public function testNothingForProtectedHwpx(): void {
		$path = $this->writeArchive([
			'Preview/PrvImage.png' => self::PNG . 'data',
			'META-INF/manifest.xml' => '<odf:manifest><odf:file-entry><odf:encryption-data/></odf:file-entry></odf:manifest>',
		]);
		$this->assertNull($this->reader->read($path));
	}

	public function testOnlyReturnsImages(): void {
		$this->assertNull($this->reader->read($this->writeArchive(['Preview/PrvImage.png' => '<svg onload="alert(1)"/>'])));
		$this->assertNull($this->reader->read($this->writeArchive(['Contents/section0.xml' => '<xml/>'])));
	}

	public function testRefusesHugeEntries(): void {
		$path = $this->writeArchive(['Preview/PrvImage.png' => self::PNG . str_repeat("\0", PreviewImageReader::MAX_IMAGE_SIZE)]);
		$this->assertNull($this->reader->read($path));
	}

	public function testNothingForOtherFiles(): void {
		foreach (['', 'x', 'this is not an HWP document', "PK\x03\x04broken", "HWP Document File V3.00 \x1A\1\2\3\4\5"] as $content) {
			$this->assertNull($this->reader->read($this->write($content)));
		}
		$this->assertNull($this->reader->read('/does/not/exist.hwp'));
	}

	public function testCutOffFiles(): void {
		$content = (string)file_get_contents(self::HWP);
		$original = $this->reader->read(self::HWP);
		for ($length = 0; $length < strlen($content); $length += 397) {
			$image = $this->reader->read($this->write(substr($content, 0, $length)));
			$this->assertTrue($image === null || $image === $original, "cut off at $length");
		}
	}

	/**
	 * Whatever is in the file, reading must end quickly and without errors.
	 */
	public function testDamagedFiles(): void {
		$content = (string)file_get_contents(self::HWP);
		mt_srand(1);
		$start = microtime(true);
		for ($round = 0; $round < 1500; $round++) {
			$damaged = $content;
			for ($changes = mt_rand(1, 40); $changes > 0; $changes--) {
				// Half of the changes hit the header, where the structure is described
				$position = mt_rand(0, 1) === 1 ? mt_rand(8, 511) : mt_rand(512, strlen($content) - 4);
				$value = [0, 1, mt_rand(0, 40), 0xFFFFFFFE, mt_rand(0, 0xFFFFFFFF)][mt_rand(0, 4)];
				$damaged = substr_replace($damaged, pack('V', $value), $position, 4);
			}
			$image = $this->reader->read($this->write($damaged));
			$this->assertTrue($image === null || strlen($image) <= PreviewImageReader::MAX_IMAGE_SIZE);
		}
		$this->assertLessThan(30, microtime(true) - $start);
	}

	public function testEndlessChain(): void {
		$content = (string)file_get_contents(self::HWP);
		// Every sector points to itself
		/** @var array{1: int} $fatSector */
		$fatSector = unpack('V', $content, 0x4C);
		$loop = '';
		for ($sector = 0; $sector < 128; $sector++) {
			$loop .= pack('V', $sector);
		}
		$content = substr_replace($content, $loop, ($fatSector[1] + 1) * 512, 512);
		$file = fopen($this->write($content), 'rb');
		$this->assertNotFalse($file);

		$this->expectException(InvalidDocumentException::class);
		$this->expectExceptionMessage('Endless');
		new CompoundFile($file);
	}
}
