<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Tests\Unit\MimeType;

use OCA\HwpViewerApp\MimeType\MimeTypeConfig;
use PHPUnit\Framework\TestCase;

class MimeTypeConfigTest extends TestCase {
	public function testAddMappingsToEmptyConfig(): void {
		$this->assertSame([
			'hwp' => ['application/x-hwp'],
			'hwpx' => ['application/hwp+zip'],
			'hwt' => ['application/x-hwp'],
			'hml' => ['application/vnd.hancom.hwpml'],
		], MimeTypeConfig::addMappings([]));
	}

	public function testAddMappingsKeepsOtherEntriesAndAdminChoices(): void {
		$existing = [
			'_comment' => 'managed by the admin',
			'hwp' => ['application/haansofthwp'],
			'drawio' => ['application/x-drawio'],
		];

		$this->assertSame([
			'_comment' => 'managed by the admin',
			'hwp' => ['application/haansofthwp'],
			'drawio' => ['application/x-drawio'],
			'hwpx' => ['application/hwp+zip'],
			'hwt' => ['application/x-hwp'],
			'hml' => ['application/vnd.hancom.hwpml'],
		], MimeTypeConfig::addMappings($existing));
	}

	public function testAddMappingsIsIdempotent(): void {
		$once = MimeTypeConfig::addMappings(['drawio' => ['application/x-drawio']]);
		$this->assertSame($once, MimeTypeConfig::addMappings($once));
	}

	public function testRemoveMappingsOnlyRemovesOurOwnEntries(): void {
		$config = [
			'hwp' => ['application/haansofthwp'],
			'hwpx' => ['application/hwp+zip'],
			'drawio' => ['application/x-drawio'],
		];

		$this->assertSame([
			'hwp' => ['application/haansofthwp'],
			'drawio' => ['application/x-drawio'],
		], MimeTypeConfig::removeMappings($config));
	}

	public function testRemoveMappingsUndoesAddMappings(): void {
		$before = ['drawio' => ['application/x-drawio']];
		$this->assertSame($before, MimeTypeConfig::removeMappings(MimeTypeConfig::addMappings($before)));
	}

	public function testEffectiveMimeTypesPreferConfiguredMapping(): void {
		$this->assertSame([
			'hwp' => 'application/haansofthwp',
			'hwpx' => 'application/hwp+zip',
			'hwt' => 'application/x-hwp',
			'hml' => 'application/vnd.hancom.hwpml',
		], MimeTypeConfig::effectiveMimeTypes([
			'hwp' => ['application/haansofthwp'],
		]));
	}

	public function testEffectiveMimeTypesIgnoreMalformedEntries(): void {
		$this->assertSame([
			'hwp' => 'application/x-hwp',
			'hwpx' => 'application/hwp+zip',
			'hwt' => 'application/x-hwp',
			'hml' => 'application/vnd.hancom.hwpml',
		], MimeTypeConfig::effectiveMimeTypes([
			'hwp' => 'application/not-an-array',
			'hwpx' => [''],
		]));
	}

	public function testAddAliasesSkipsMimesThatAlreadyHaveAnIcon(): void {
		$aliases = MimeTypeConfig::addAliases(
			['application/x-hwp' => 'x-office/presentation'],
			['hwp' => 'application/x-hwp', 'hwpx' => 'application/hwp+zip'],
			['application/hwp+zip' => 'package/x-generic'],
		);

		$this->assertSame(['application/x-hwp' => 'x-office/presentation'], $aliases);
	}

	public function testAddAliasesUsesDocumentIcon(): void {
		$this->assertSame([
			'application/x-hwp' => 'x-office/document',
			'application/hwp+zip' => 'x-office/document',
			'application/vnd.hancom.hwpml' => 'x-office/document',
		], MimeTypeConfig::addAliases([], MimeTypeConfig::MAPPINGS));
	}

	public function testRemoveAliasesOnlyRemovesOurIcons(): void {
		$this->assertSame([
			'application/hwp+zip' => 'package/x-generic',
			'image/x-custom' => 'image',
		], MimeTypeConfig::removeAliases([
			'application/x-hwp' => 'x-office/document',
			'application/hwp+zip' => 'package/x-generic',
			'image/x-custom' => 'image',
		]));
	}
}
