// Generates src/app/favicon.ico and public/icon-{192,512}.png from src/app/icon.svg,
// locally (no network).
// Usage: node scripts/generate-favicon.mjs
// The ICO holds 16, 32 and 48 px PNG images (PNG-in-ICO is supported by all current browsers).
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import sharp from "sharp";

const root = process.cwd();
const svg = readFileSync(resolve(root, "src/app/icon.svg"));
const sizes = [16, 32, 48];

const images = await Promise.all(
  sizes.map((size) => sharp(svg, { density: 384 }).resize(size, size).png().toBuffer()),
);

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(images.length, 4);

let offset = 6 + 16 * images.length;
const entries = images.map((data, i) => {
  const entry = Buffer.alloc(16);
  const size = sizes[i];
  entry.writeUInt8(size === 256 ? 0 : size, 0);
  entry.writeUInt8(size === 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2); // palette
  entry.writeUInt8(0, 3); // reserved
  entry.writeUInt16LE(1, 4); // colour planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(data.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += data.length;
  return entry;
});

const ico = Buffer.concat([header, ...entries, ...images]);
writeFileSync(resolve(root, "src/app/favicon.ico"), ico);

// PWA install icons.
for (const size of [192, 512]) {
  const png = await sharp(svg, { density: 1200 }).resize(size, size).png().toBuffer();
  writeFileSync(resolve(root, `public/icon-${size}.png`), png);
}
console.log(`Wrote src/app/favicon.ico (${ico.length} bytes, sizes ${sizes.join(", ")})`);
