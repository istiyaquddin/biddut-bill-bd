import fs from "fs";
import zlib from "zlib";

fs.mkdirSync("public/icons", { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crcBuf = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, t, data, crc]);
}

function pointInTri(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function makeIcon(size, maskable, outPath) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const pad = maskable ? 0.22 : 0.14;
  const s = size * (1 - pad * 2);
  const ox = size * pad;
  const oy = size * pad;

  const p = (nx, ny) => [ox + nx * s, oy + ny * s];
  const [t1x, t1y] = p(0.58, 0.05);
  const [t2x, t2y] = p(0.22, 0.55);
  const [t3x, t3y] = p(0.5, 0.55);
  const [b1x, b1y] = p(0.42, 0.95);
  const [b2x, b2y] = p(0.78, 0.45);
  const [b3x, b3y] = p(0.5, 0.45);

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const inBolt =
        pointInTri(x, y, t1x, t1y, t2x, t2y, t3x, t3y) ||
        pointInTri(x, y, b1x, b1y, b2x, b2y, b3x, b3y);
      if (inBolt) {
        raw[idx] = 254;
        raw[idx + 1] = 240;
        raw[idx + 2] = 138;
        raw[idx + 3] = 255;
      } else {
        raw[idx] = 5;
        raw[idx + 1] = 150;
        raw[idx + 2] = 105;
        raw[idx + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  fs.writeFileSync(outPath, png);
}

makeIcon(192, false, "public/icons/icon-192.png");
makeIcon(512, false, "public/icons/icon-512.png");
makeIcon(512, true, "public/icons/icon-maskable-512.png");
console.log("Generated PNG icons successfully.");
