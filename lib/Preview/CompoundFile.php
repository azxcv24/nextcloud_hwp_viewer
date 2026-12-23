<?php

declare(strict_types=1);
// SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\HwpViewerApp\Preview;

/**
 * Reads single streams out of a compound file (OLE2 / CFB), the container of
 * HWP 5 documents. Only reads the parts it needs, so it is fast on large files.
 *
 * Files come from users and may be damaged on purpose: every chain is limited
 * to the size of the data it can belong to, so a loop cannot hang the server.
 */
final class CompoundFile {
	private const SIGNATURE = "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1";
	private const HEADER_SIZE = 512;
	private const HEADER_FAT_ENTRIES = 109;
	private const DIRECTORY_ENTRY_SIZE = 128;
	private const TYPE_STREAM = 2;
	private const TYPE_ROOT = 5;
	private const MINI_SECTOR_SIZE = 64;
	/** Larger values mark the end of a chain, free sectors and the like. */
	private const MAX_SECTOR = 0xFFFFFFFA;
	/** Documents have a few hundred streams at most. */
	private const MAX_DIRECTORY_SIZE = 4 * 1024 * 1024;

	private int $sectorSize;
	private int $miniStreamCutoff;
	/** @var list<int> sectors that contain the file allocation table */
	private array $fatSectors;
	/** @var array<int, array<int, int>> parts of the table read so far */
	private array $fat = [];
	/** @var array<array-key, array{start: int, size: int}> location of each stream by name */
	private array $streams = [];
	/** @var array{start: int, size: int} */
	private array $miniStream = ['start' => self::MAX_SECTOR, 'size' => 0];
	private int $firstMiniFatSector;
	private int $miniFatSectorCount;
	private int $fileSize;

	/**
	 * @param resource $file seekable stream
	 * @throws InvalidDocumentException
	 */
	public function __construct(
		private $file,
	) {
		fseek($file, 0, SEEK_END);
		$this->fileSize = (int)ftell($file);
		$header = $this->readAt(0, self::HEADER_SIZE);
		if (strlen($header) < self::HEADER_SIZE || !str_starts_with($header, self::SIGNATURE)) {
			throw new InvalidDocumentException('Not a compound file');
		}
		$sectorShift = self::uint16($header, 0x1E);
		if ($sectorShift !== 9 && $sectorShift !== 12) {
			throw new InvalidDocumentException('Unsupported sector size');
		}
		$this->sectorSize = 1 << $sectorShift;
		$this->miniStreamCutoff = self::uint32($header, 0x38);
		$this->firstMiniFatSector = self::uint32($header, 0x3C);
		$this->miniFatSectorCount = self::uint32($header, 0x40);
		$this->fatSectors = $this->readFatSectors($header);
		$this->readDirectory(self::uint32($header, 0x30));
	}

	/**
	 * @param string $name name of a stream
	 * @param int $maxSize refuse larger streams
	 * @return string|null the content, null when there is no such stream or it is too large
	 * @throws InvalidDocumentException
	 */
	public function getStream(string $name, int $maxSize): ?string {
		$stream = $this->streams[$name] ?? null;
		if ($stream === null || $stream['size'] === 0 || $stream['size'] > $maxSize) {
			return null;
		}
		return $stream['size'] < $this->miniStreamCutoff
			? $this->readMiniStream($stream['start'], $stream['size'])
			: $this->readChain($stream['start'], $stream['size']);
	}

	/**
	 * @return list<int>
	 */
	private function readFatSectors(string $header): array {
		$sectors = array_values(unpack('V' . (string)self::HEADER_FAT_ENTRIES, $header, 0x4C) ?: []);
		// Files over about 7 MB continue the list in further sectors.
		$next = self::uint32($header, 0x44);
		$perSector = intdiv($this->sectorSize, 4) - 1;
		for ($remaining = $this->sectorCount(); $next < self::MAX_SECTOR && $remaining > 0; $remaining--) {
			$entries = array_values(unpack('V*', $this->readSector($next)) ?: []);
			$next = $entries[$perSector];
			array_push($sectors, ...array_slice($entries, 0, $perSector));
		}
		return array_values(array_filter($sectors, static fn (int $sector): bool => $sector < self::MAX_SECTOR));
	}

	private function readDirectory(int $start): void {
		$directory = $this->readChain($start, self::MAX_DIRECTORY_SIZE, true);
		for ($offset = 0; $offset + self::DIRECTORY_ENTRY_SIZE <= strlen($directory); $offset += self::DIRECTORY_ENTRY_SIZE) {
			$entry = substr($directory, $offset, self::DIRECTORY_ENTRY_SIZE);
			$type = ord($entry[0x42]);
			$location = ['start' => self::uint32($entry, 0x74), 'size' => self::uint32($entry, 0x78)];
			if ($type === self::TYPE_ROOT) {
				$this->miniStream = $location;
			} elseif ($type === self::TYPE_STREAM) {
				$nameLength = max(0, min(64, self::uint16($entry, 0x40)) - 2);
				$name = mb_convert_encoding(substr($entry, 0, $nameLength), 'UTF-8', 'UTF-16LE');
				$this->streams[$name] ??= $location;
			}
		}
	}

	/**
	 * @param bool $untilEnd the size is only a limit, read until the chain ends
	 */
	private function readChain(int $sector, int $size, bool $untilEnd = false): string {
		if (!$untilEnd && $size > $this->fileSize) {
			throw new InvalidDocumentException('Stream is larger than the file');
		}
		$data = '';
		$remaining = $this->sectorCount();
		while (strlen($data) < $size && $sector < self::MAX_SECTOR) {
			if ($remaining-- <= 0) {
				throw new InvalidDocumentException('Endless sector chain');
			}
			$data .= $this->readSector($sector);
			$sector = $this->nextSector($sector);
		}
		if (!$untilEnd && strlen($data) < $size) {
			throw new InvalidDocumentException('Stream is cut off');
		}
		return substr($data, 0, $size);
	}

	/**
	 * Small streams share the sectors of one larger stream.
	 */
	private function readMiniStream(int $sector, int $size): string {
		$table = array_values(unpack('V*', $this->readChain(
			$this->firstMiniFatSector,
			$this->miniFatSectorCount * $this->sectorSize,
		)) ?: []);
		$container = $this->readChain($this->miniStream['start'], $this->miniStream['size']);
		$data = '';
		while (strlen($data) < $size) {
			// The size is below the cutoff, so this also ends on a loop.
			$part = substr($container, $sector * self::MINI_SECTOR_SIZE, self::MINI_SECTOR_SIZE);
			if ($part === '' || $sector >= self::MAX_SECTOR) {
				throw new InvalidDocumentException('Small stream is cut off');
			}
			$data .= $part;
			$sector = $table[$sector] ?? self::MAX_SECTOR;
		}
		return substr($data, 0, $size);
	}

	private function nextSector(int $sector): int {
		$perSector = intdiv($this->sectorSize, 4);
		$part = intdiv($sector, $perSector);
		if (!isset($this->fat[$part])) {
			if (!isset($this->fatSectors[$part])) {
				throw new InvalidDocumentException('Sector outside of the allocation table');
			}
			$this->fat[$part] = array_values(unpack('V*', $this->readSector($this->fatSectors[$part])) ?: []);
		}
		return $this->fat[$part][$sector % $perSector];
	}

	private function readSector(int $sector): string {
		$data = $this->readAt(($sector + 1) * $this->sectorSize, $this->sectorSize);
		// The last sector may be shorter than the others.
		return str_pad($data, $this->sectorSize, "\0");
	}

	private function readAt(int $offset, int $length): string {
		if ($offset >= $this->fileSize || fseek($this->file, $offset) !== 0) {
			throw new InvalidDocumentException('Position outside of the file');
		}
		$data = stream_get_contents($this->file, $length);
		if ($data === false || $data === '') {
			throw new InvalidDocumentException('Could not read the file');
		}
		return $data;
	}

	private function sectorCount(): int {
		return intdiv($this->fileSize, $this->sectorSize) + 1;
	}

	private static function uint16(string $data, int $offset): int {
		return self::unpackInt('v', $data, $offset, 2);
	}

	private static function uint32(string $data, int $offset): int {
		return self::unpackInt('V', $data, $offset, 4);
	}

	private static function unpackInt(string $format, string $data, int $offset, int $length): int {
		if (strlen($data) < $offset + $length) {
			throw new InvalidDocumentException('Header is cut off');
		}
		/** @var array{1: int} $values */
		$values = unpack($format, $data, $offset);
		return $values[1];
	}
}
