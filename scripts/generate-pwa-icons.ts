/**
 * Generates the PWA icons in `public/pwa/` from the brand SVG.
 *
 * Run with `bun run icons:pwa` and commit the PNG files: they are not generated at build time.
 *
 * Source: `public/brand/lanzate-icon-primary-white.svg` (white mark on a coral rounded square). It reads on
 * light and dark backgrounds because it brings its own coral background.
 *
 * - icon-192.png / icon-512.png ("any"): the SVG as is, with transparent corners.
 * - icon-maskable-512.png ("maskable"): a full-bleed coral square with the logo at 80 % in the middle, so the
 *   platform can crop it to a circle or squircle without cutting the mark (the safe zone is 80 %).
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Resvg } from '@resvg/resvg-js';

const ROOT = join(import.meta.dir, '..');
const SOURCE_SVG = join(ROOT, 'public', 'brand', 'lanzate-icon-primary-white.svg');
const OUTPUT_DIR = join(ROOT, 'public', 'pwa');

/** Same coral as the rounded square of the source SVG (and `theme_color` of the manifest). */
const BRAND_BACKGROUND = '#F96C4A';
/** Share of the maskable canvas the logo takes. */
const MASKABLE_LOGO_SCALE = 0.8;

function render(svg: string, size: number): Buffer {
  return new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
}

function main() {
  const source = readFileSync(SOURCE_SVG, 'utf8');
  const viewBox = /viewBox="([^"]+)"/.exec(source)?.[1];
  const inner = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(source)?.[1];

  if (!viewBox || inner === undefined) {
    throw new Error(`Unexpected SVG shape: ${SOURCE_SVG}`);
  }

  mkdirSync(OUTPUT_DIR, { recursive: true });

  writeFileSync(join(OUTPUT_DIR, 'icon-192.png'), render(source, 192));
  writeFileSync(join(OUTPUT_DIR, 'icon-512.png'), render(source, 512));

  const canvas = 512;
  const logoSize = canvas * MASKABLE_LOGO_SCALE;
  const offset = (canvas - logoSize) / 2;
  const maskable =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}">` +
    `<rect width="${canvas}" height="${canvas}" fill="${BRAND_BACKGROUND}"/>` +
    `<svg x="${offset}" y="${offset}" width="${logoSize}" height="${logoSize}" viewBox="${viewBox}">${inner}</svg>` +
    `</svg>`;

  writeFileSync(join(OUTPUT_DIR, 'icon-maskable-512.png'), render(maskable, canvas));

  console.log(`PWA icons written to ${OUTPUT_DIR}`);
}

main();
