/* Deterministic PWA icon renderer: no dependencies, no network, reproducible. */
const zlib = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');

const CRC = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}

function encodePng(width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const hex = (value) => [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];

const GOLD = hex(0xffd24a);
const GOLD_DEEP = hex(0xd9a53c);
const INK = hex(0x0b1210);
const NAVY = hex(0x101d30);
const TEAL = hex(0x4ad9e8);

function diamond(x, y, cx, cy, r) {
  return Math.abs(x - cx) + Math.abs(y - cy) - r;
}

function sample(x, y, inset) {
  const cx = 0.5;
  const cy = 0.5;
  const scale = 1 - inset;

  const glow = Math.max(0, 1 - Math.hypot(x - cx, y - cy) * 1.35);
  let r = mix(8, 18, glow);
  let g = mix(13, 31, glow);
  let b = mix(22, 48, glow);

  const dOuter = diamond(x, y, cx, cy, 0.40 * scale);
  const dInner = diamond(x, y, cx, cy, 0.22 * scale);
  const dCore = diamond(x, y, cx, cy, 0.13 * scale);

  if (dOuter <= 0) {
    const t = clamp01((y - (cy - 0.4 * scale)) / (0.8 * scale));
    r = mix(GOLD[0], GOLD_DEEP[0], t);
    g = mix(GOLD[1], GOLD_DEEP[1], t);
    b = mix(GOLD[2], GOLD_DEEP[2], t);
  }
  if (dInner <= 0) {
    const t = clamp01((y - (cy - 0.22 * scale)) / (0.44 * scale));
    r = mix(NAVY[0], INK[0], t);
    g = mix(NAVY[1], INK[1], t);
    b = mix(NAVY[2], INK[2], t);
  }
  if (dCore <= 0) {
    r = TEAL[0];
    g = TEAL[1];
    b = TEAL[2];
  }

  const ring = Math.abs(Math.hypot(x - cx, y - cy) - 0.455 * scale) - 0.009;
  if (ring <= 0 && dOuter > 0) {
    r = GOLD[0];
    g = GOLD[1];
    b = GOLD[2];
  }

  return [r, g, b];
}

function render(size, inset) {
  const rgb = Buffer.alloc(size * size * 3);
  const sub = 4;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < sub; sy += 1) {
        for (let sx = 0; sx < sub; sx += 1) {
          const x = (px + (sx + 0.5) / sub) / size;
          const y = (py + (sy + 0.5) / sub) / size;
          const c = sample(x, y, inset);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const n = sub * sub;
      const o = (py * size + px) * 3;
      rgb[o] = Math.round(r / n);
      rgb[o + 1] = Math.round(g / n);
      rgb[o + 2] = Math.round(b / n);
    }
  }
  return encodePng(size, size, rgb);
}

const outDir = path.join(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });
const targets = [
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['icon-maskable-512.png', 512, 0.12],
  ['apple-touch-icon.png', 180, 0],
];
for (const [name, size, inset] of targets) {
  const png = render(size, inset);
  fs.writeFileSync(path.join(outDir, name), png);
  console.log(`${name}: ${size}x${size}, ${png.length} bytes`);
}
