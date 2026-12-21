// Renders the placeholder app icons (teal tile, white house) into public/.
// Run with: npm run icons
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const TEAL = "#0F766E";
const HOUSE = "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z";

/** @param {{ size: number, rounded: boolean, scale: number }} o */
function svg({ size, rounded, scale }) {
  const radius = rounded ? size * 0.22 : 0;
  const glyph = size * scale; // house drawn in a 24-unit box
  const offset = (size - glyph) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${radius}" fill="${TEAL}"/>
  <g transform="translate(${offset} ${offset}) scale(${glyph / 24})">
    <path d="${HOUSE}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

const outputs = [
  // iOS rounds the corners itself, so the apple icon is a full square.
  { file: "public/apple-touch-icon.png", size: 180, rounded: false, scale: 0.56 },
  { file: "public/icons/icon-192.png", size: 192, rounded: true, scale: 0.54 },
  { file: "public/icons/icon-512.png", size: 512, rounded: true, scale: 0.54 },
  // Maskable icons keep the glyph inside the central safe zone.
  { file: "public/icons/icon-maskable-512.png", size: 512, rounded: false, scale: 0.44 },
  { file: "public/icons/favicon-32.png", size: 32, rounded: true, scale: 0.62 },
];

await mkdir("public/icons", { recursive: true });
for (const o of outputs) {
  await sharp(Buffer.from(svg(o))).png().toFile(o.file);
  console.log("wrote", o.file);
}
