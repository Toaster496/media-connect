/**
 * Package script — creates a ZIP of dist/ for Chrome Web Store upload.
 */

import { existsSync, readdirSync, statSync } from 'fs';
import { join, basename } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const __dirname = fileURLToPath(new URL('..', import.meta.url));
const ROOT = __dirname;
const DIST = join(ROOT, 'dist');

if (!existsSync(DIST)) {
  console.error('✗ dist/ not found. Run `npm run build` first.');
  process.exit(1);

}

// Use Node's built-in zlib for ZIP creation (no external deps)
import { deflateRawSync } from 'zlib';

const OUTPUT = join(ROOT, 'media-connect-v1.0.0.zip');

function addFileToZip(zipEntries, filePath, archivePath) {
  const content = require('fs').readFileSync(filePath);
  const compressed = deflateRawSync(content);
  zipEntries.push({
    name: archivePath,
    content,
    compressed,
    crc32: crc32(content),
    size: content.length,
    compressedSize: compressed.length,
  });
}

function walkDir(zipEntries, dir, prefix) {
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    const archivePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      walkDir(zipEntries, full, archivePath);
    } else {
      addFileToZip(zipEntries, full, archivePath);
    }
  }
}

// CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c;
}

function crc32(data) {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeZip(entries, outputPath) {
  const fd = require('fs').openSync(outputPath, 'w');
  let offset = 0;
  const centralDirEntries = [];

  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.name, 'utf-8');
    const localHeader = Buffer.alloc(30 + nameBytes.length);
    let pos = 0;
    localHeader.writeUInt32LE(0x04034b50, pos); pos += 4; // signature
    localHeader.writeUInt16LE(20, pos); pos += 2; // version needed
    localHeader.writeUInt16LE(0, pos); pos += 2; // flags
    localHeader.writeUInt16LE(8, pos); pos += 2; // compression (deflate)
    localHeader.writeUInt16LE(0, pos); pos += 2; // mod time
    localHeader.writeUInt16LE(0, pos); pos += 2; // mod date
    localHeader.writeUInt32LE(entry.crc32, pos); pos += 4;
    localHeader.writeUInt32LE(entry.compressedSize, pos); pos += 4;
    localHeader.writeUInt32LE(entry.size, pos); pos += 4;
    localHeader.writeUInt16LE(nameBytes.length, pos); pos += 2;
    localHeader.writeUInt16LE(0, pos); pos += 2; // extra field
    nameBytes.copy(localHeader, pos);

    const headerOffset = offset;
    require('fs').writeSync(fd, localHeader);
    require('fs').writeSync(fd, entry.compressed);

    centralDirEntries.push({ ...entry, nameBytes, headerOffset });
    offset += localHeader.length + entry.compressedSize;
  }

  const centralDirStart = offset;
  for (const entry of centralDirEntries) {
    const centralHeader = Buffer.alloc(46 + entry.nameBytes.length);
    let pos = 0;
    centralHeader.writeUInt32LE(0x02014b50, pos); pos += 4;
    centralHeader.writeUInt16LE(20, pos); pos += 2;
    centralHeader.writeUInt16LE(20, pos); pos += 2;
    centralHeader.writeUInt16LE(0, pos); pos += 2;
    centralHeader.writeUInt16LE(8, pos); pos += 2;
    centralHeader.writeUInt16LE(0, pos); pos += 2;
    centralHeader.writeUInt16LE(0, pos); pos += 2;
    centralHeader.writeUInt32LE(entry.crc32, pos); pos += 4;
    centralHeader.writeUInt32LE(entry.compressedSize, pos); pos += 4;
    centralHeader.writeUInt32LE(entry.size, pos); pos += 4;
    centralHeader.writeUInt16LE(entry.nameBytes.length, pos); pos += 2;
    centralHeader.writeUInt16LE(0, pos); pos += 2;
    centralHeader.writeUInt16LE(0, pos); pos += 2;
    centralHeader.writeUInt16LE(0, pos); pos += 2;
    centralHeader.writeUInt16LE(0, pos); pos += 2;
    centralHeader.writeUInt32LE(0, pos); pos += 4;
    centralHeader.writeUInt32LE(entry.headerOffset, pos); pos += 4;
    entry.nameBytes.copy(centralHeader, pos);

    require('fs').writeSync(fd, centralHeader);
    offset += centralHeader.length;
  }

  const centralDirSize = offset - centralDirStart;
  const endRecord = Buffer.alloc(22);
  let pos = 0;
  endRecord.writeUInt32LE(0x06054b50, pos); pos += 4;
  endRecord.writeUInt16LE(0, pos); pos += 2;
  endRecord.writeUInt16LE(0, pos); pos += 2;
  endRecord.writeUInt16LE(centralDirEntries.length, pos); pos += 2;
  endRecord.writeUInt16LE(centralDirEntries.length, pos); pos += 2;
  endRecord.writeUInt32LE(centralDirSize, pos); pos += 4;
  endRecord.writeUInt32LE(centralDirStart, pos); pos += 4;
  endRecord.writeUInt16LE(0, pos); pos += 2;

  require('fs').writeSync(fd, endRecord);
  require('fs').closeSync(fd);
}

const entries = [];
walkDir(entries, DIST, '');
writeZip(entries, OUTPUT);

const stat = statSync(OUTPUT);
console.log(`✓ Packaged ${entries.length} files → ${basename(OUTPUT)}`);
console.log(`  Size: ${(stat.size / 1024).toFixed(1)} KB`);
