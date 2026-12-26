import fs from "fs";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "../public/icons");

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(size, paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = paint(x, y, size);
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function paintIcon(x, y, size) {
  const nx = (x + 0.5) / size;
  const ny = (y + 0.5) / size;
  const bg = [10, 11, 14, 255];
  const accent = [225, 29, 72, 255];
  const white = [243, 245, 248, 255];

  const inset = 0.08;
  const radius = 0.18;
  const left = inset;
  const right = 1 - inset;
  const top = inset;
  const bottom = 1 - inset;
  const inRounded =
    nx >= left &&
    nx <= right &&
    ny >= top &&
    ny <= bottom &&
    (nx >= left + radius || ny >= top + radius || dist(nx, ny, left + radius, top + radius) <= radius) &&
    (nx <= right - radius || ny >= top + radius || dist(nx, ny, right - radius, top + radius) <= radius) &&
    (nx >= left + radius || ny <= bottom - radius || dist(nx, ny, left + radius, bottom - radius) <= radius) &&
    (nx <= right - radius || ny <= bottom - radius || dist(nx, ny, right - radius, bottom - radius) <= radius);

  if (!inRounded) return bg;

  const cx = 0.5;
  const cy = 0.5;
  const dx = nx - cx;
  const dy = ny - cy;
  if (dx * dx + dy * dy <= 0.22 * 0.22) {
    const px = nx - 0.46;
    const py = ny - 0.5;
    if (px > 0 && px < 0.16 && Math.abs(py) < 0.11 - px * 0.55) {
      return white;
    }
    return accent;
  }

  return [18, 21, 27, 255];
}

function dist(x1, y1, x2, y2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return Math.sqrt(dx * dx + dy * dy);
}

fs.mkdirSync(outDir, { recursive: true });
for (const size of [180, 192, 512]) {
  const name =
    size === 180 ? "apple-touch-icon.png" : `icon-${size}.png`;
  fs.writeFileSync(path.join(outDir, name), encodePng(size, paintIcon));
}

console.log(`Wrote PWA icons to ${outDir}`);
