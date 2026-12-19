const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function makePng(size) {
  const bg = [47, 111, 237, 255];
  const white = [255, 255, 255, 255];
  const clear = [0, 0, 0, 0];
  const raw = Buffer.alloc((size * 4 + 1) * size);

  const radius = size * 0.22;
  const t = Math.max(1, Math.round(size * 0.06));
  const left = Math.round(size * 0.24);
  const right = Math.round(size * 0.76);
  const top = Math.round(size * 0.3);
  const bottom = Math.round(size * 0.7);
  const cx0 = Math.floor(size / 2 - t / 2);
  const cx1 = cx0 + t;
  const my0 = Math.floor(size / 2 - t / 2);
  const my1 = my0 + t;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const nx = Math.min(Math.max(x, radius), size - 1 - radius);
      const ny = Math.min(Math.max(y, radius), size - 1 - radius);
      let px = (x - nx) ** 2 + (y - ny) ** 2 > radius ** 2 ? clear : bg;

      const inBox = x >= left && x < right && y >= top && y < bottom;
      const inHole = x >= left + t && x < right - t && y >= top + t && y < bottom - t;
      const boxStroke = inBox && !inHole;
      const vertical = x >= cx0 && x < cx1 && y >= Math.round(size * 0.14) && y < Math.round(size * 0.86);
      const horizontal = y >= my0 && y < my1 && x >= left && x < right;
      if (boxStroke || vertical || horizontal) px = white;

      const p = rowStart + 1 + x * 4;
      raw[p] = px[0];
      raw[p + 1] = px[1];
      raw[p + 2] = px[2];
      raw[p + 3] = px[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  fs.writeFileSync(path.join(outDir, `icon${size}.png`), makePng(size));
}
console.log('icons written to', outDir);
