/**
 * Build a POSIX-path source archive for Mozilla Add-ons (AMO) review.
 * Avoids PowerShell Compress-Archive backslash entries rejected by AMO.
 */
import fs from "fs";
import path from "path";
import zlib from "zlib";

const rootDir = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
const version = pkg.version || "0.0.0";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function collectSourceFiles(entries) {
  const files = [];
  function walk(relOrFull) {
    const fullPath = path.isAbsolute(relOrFull) ? relOrFull : path.join(rootDir, relOrFull);
    if (!fs.existsSync(fullPath)) return;
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      for (const child of fs.readdirSync(fullPath).sort()) {
        walk(path.join(fullPath, child));
      }
    } else if (stat.isFile()) {
      const relPath = path.relative(rootDir, fullPath).split(path.sep).join("/");
      files.push({ fullPath, relPath, stat });
    }
  }
  for (const item of entries) walk(item);
  return files;
}

const sourceEntries = [
  "LICENSE",
  "package.json",
  "package-lock.json",
  "README.md",
  "PRIVACY.md",
  "scripts",
  "public",
  "src",
];

const files = collectSourceFiles(sourceEntries);
const localChunks = [];
const centralChunks = [];
let offset = 0;

for (const file of files) {
  const raw = fs.readFileSync(file.fullPath);
  const { dosTime, dosDate } = toDosTimeDate(file.stat.mtime);
  const nameBuf = Buffer.from(file.relPath, "utf8");
  const crc = crc32(raw);

  const compressed = raw.length > 0 ? zlib.deflateRawSync(raw, { level: 9 }) : raw;
  const useDeflate = compressed.length < raw.length;
  const payload = useDeflate ? compressed : raw;
  const method = useDeflate ? 8 : 0;

  const localHeader = Buffer.alloc(30);
  localHeader.writeUInt32LE(0x04034b50, 0);
  localHeader.writeUInt16LE(20, 4);
  localHeader.writeUInt16LE(0x0800, 6);
  localHeader.writeUInt16LE(method, 8);
  localHeader.writeUInt16LE(dosTime, 10);
  localHeader.writeUInt16LE(dosDate, 12);
  localHeader.writeUInt32LE(crc, 14);
  localHeader.writeUInt32LE(payload.length, 18);
  localHeader.writeUInt32LE(raw.length, 22);
  localHeader.writeUInt16LE(nameBuf.length, 26);
  localChunks.push(localHeader, nameBuf, payload);

  const centralHeader = Buffer.alloc(46);
  centralHeader.writeUInt32LE(0x02014b50, 0);
  centralHeader.writeUInt16LE(20, 4);
  centralHeader.writeUInt16LE(20, 6);
  centralHeader.writeUInt16LE(0x0800, 8);
  centralHeader.writeUInt16LE(method, 10);
  centralHeader.writeUInt16LE(dosTime, 12);
  centralHeader.writeUInt16LE(dosDate, 14);
  centralHeader.writeUInt32LE(crc, 16);
  centralHeader.writeUInt32LE(payload.length, 20);
  centralHeader.writeUInt32LE(raw.length, 24);
  centralHeader.writeUInt16LE(nameBuf.length, 28);
  centralHeader.writeUInt32LE(offset, 42);
  centralChunks.push(centralHeader, nameBuf);

  offset += localHeader.length + nameBuf.length + payload.length;
}

const centralSize = centralChunks.reduce((sum, buf) => sum + buf.length, 0);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(files.length, 8);
eocd.writeUInt16LE(files.length, 10);
eocd.writeUInt32LE(centralSize, 12);
eocd.writeUInt32LE(offset, 16);

const releaseDir = path.join(rootDir, "release");
fs.mkdirSync(releaseDir, { recursive: true });
const outPath = path.join(releaseDir, `modern-translator-firefox-v${version}-source.zip`);
const zipBuffer = Buffer.concat([...localChunks, ...centralChunks, eocd]);
fs.writeFileSync(outPath, zipBuffer);

console.log(
  `Packed [firefox-source] ${files.length} files -> ${path.relative(rootDir, outPath)} (${(zipBuffer.length / 1024).toFixed(1)} KB)`
);
