import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function crc32(buf) {
  let table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      if (c & 1) c = 0xedb88320 ^ (c >>> 1);
      else c = c >>> 1;
    }
    table[n] = c;
  }
  let crc = 0 ^ -1;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function createPng(width, height, isMaskable = false) {
  // Signature
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // 8-bit depth
  ihdrData[9] = 6; // RGBA color type
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace
  const ihdr = makeChunk('IHDR', ihdrData);

  // Raw Scanlines: each row starts with filter byte 0
  const rowBytes = 1 + width * 4;
  const rawData = Buffer.alloc(height * rowBytes);

  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.min(width, height) / 2;
  const innerR = maxR * (isMaskable ? 0.65 : 0.82);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowBytes;
    rawData[rowOffset] = 0; // Filter None

    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Base Background: Rich Kuwait Emerald to Deep Teal gradient
      const ny = y / height;
      const nx = x / width;
      let r = Math.round(5 + (15 - 5) * ny);
      let g = Math.round(150 - 50 * ny);
      let b = Math.round(105 + 40 * ny);
      let a = 255;

      // Outer squircle or circular frame
      if (!isMaskable) {
        // Squircle corner fade
        const cornerR = width * 0.22;
        const qx = Math.max(0, Math.abs(dx) - (cx - cornerR));
        const qy = Math.max(0, Math.abs(dy) - (cy - cornerR));
        const cornerDist = Math.sqrt(qx * qx + qy * qy);
        if (cornerDist > cornerR) {
          a = 0;
        } else if (cornerDist > cornerR - 2) {
          a = Math.round(255 * (cornerR - cornerDist) / 2);
        }
      }

      // Golden Ring Accent
      const ringWidth = width * 0.025;
      if (Math.abs(dist - innerR) < ringWidth && a > 0) {
        // Gold color: #f59e0b
        r = 245;
        g = 158;
        b = 11;
      } else if (dist < innerR && a > 0) {
        // Inside crest center: deep midnight emerald
        r = Math.round(4 + 10 * nx);
        g = Math.round(47 + 25 * ny);
        b = Math.round(46 + 20 * nx);

        // Center stylized Injaz emblem (Alif shape in gold)
        const inCenterW = width * 0.08;
        const inCenterH = height * 0.40;
        if (Math.abs(dx) < inCenterW && dy > -inCenterH * 0.6 && dy < inCenterH * 0.7) {
          // Central pillar in bright gold #fde047
          r = 253;
          g = 224;
          b = 71;
        }

        // Hamza head at top
        const hdx = dx;
        const hdy = dy + inCenterH * 0.75;
        if (Math.sqrt(hdx * hdx + hdy * hdy) < inCenterW * 1.3) {
          r = 245;
          g = 158;
          b = 11;
        }
      }

      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = a;
    }
  }

  const deflated = zlib.deflateSync(rawData);
  const idat = makeChunk('IDAT', deflated);
  const iend = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([sig, ihdr, idat, iend]);
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), createPng(192, 192, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), createPng(512, 512, false));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), createPng(512, 512, true));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), createPng(180, 180, false));
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), createPng(64, 64, false));

console.log('Successfully generated all PWA icons in /public!');
