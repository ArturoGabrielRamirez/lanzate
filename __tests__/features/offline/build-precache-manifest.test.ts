/**
 * Precache manifest Tests
 *
 * `buildPrecacheManifest` turns the file list of `.next/static` into the URLs the service worker saves at install:
 * useful extensions only, no source maps, nothing above the cap, encoded segments, stable order.
 */

import { describe, expect, it } from 'bun:test';

import { PRECACHE_MAX_FILE_BYTES } from '@/features/offline/constants/offline.constants';
import { buildPrecacheManifest } from '@/features/offline/utils/build-precache-manifest';

describe('buildPrecacheManifest', () => {
  it('prefixes /_next/static/ and keeps the useful extensions', () => {
    const urls = buildPrecacheManifest([
      { path: 'chunks/a.js', size: 10 },
      { path: 'css/b.css', size: 10 },
      { path: 'media/f.woff2', size: 10 },
      { path: 'media/i.png', size: 10 },
      { path: 'media/s.svg', size: 10 },
    ]);

    expect(urls).toEqual([
      '/_next/static/chunks/a.js',
      '/_next/static/css/b.css',
      '/_next/static/media/f.woff2',
      '/_next/static/media/i.png',
      '/_next/static/media/s.svg',
    ]);
  });

  it('leaves out source maps, other extensions and files without extension', () => {
    const urls = buildPrecacheManifest([
      { path: 'chunks/a.js.map', size: 10 },
      { path: 'chunks/a.js', size: 10 },
      { path: 'media/x.ttf', size: 10 },
      { path: 'chunks/README', size: 10 },
      { path: 'webpack/hot.json', size: 10 },
    ]);

    expect(urls).toEqual(['/_next/static/chunks/a.js']);
  });

  it('the size cap: equal to the cap stays, one byte more goes out', () => {
    const urls = buildPrecacheManifest([
      { path: 'chunks/at-cap.js', size: PRECACHE_MAX_FILE_BYTES },
      { path: 'chunks/over.js', size: PRECACHE_MAX_FILE_BYTES + 1 },
      { path: 'chunks/zero.js', size: 0 },
    ]);

    expect(urls).toEqual(['/_next/static/chunks/at-cap.js', '/_next/static/chunks/zero.js']);
    expect(PRECACHE_MAX_FILE_BYTES).toBe(1_500_000);
  });

  it('encodes every segment (brackets, spaces) and keeps the slashes', () => {
    const urls = buildPrecacheManifest([
      { path: 'chunks/[turbopack]_browser.js', size: 1 },
      { path: 'media/my font.woff2', size: 1 },
    ]);

    expect(urls).toEqual([
      '/_next/static/chunks/%5Bturbopack%5D_browser.js',
      '/_next/static/media/my%20font.woff2',
    ]);
  });

  it('the extension check is case-insensitive', () => {
    expect(buildPrecacheManifest([{ path: 'chunks/A.JS', size: 1 }, { path: 'chunks/B.JS.MAP', size: 1 }])).toEqual([
      '/_next/static/chunks/A.JS',
    ]);
  });

  it('stable order and no duplicates: the same files in any order give the same list', () => {
    const files = [
      { path: 'chunks/c.js', size: 1 },
      { path: 'chunks/a.js', size: 1 },
      { path: 'chunks/b.js', size: 1 },
      { path: 'chunks/a.js', size: 1 },
    ];

    const first = buildPrecacheManifest(files);
    const second = buildPrecacheManifest([...files].reverse());

    expect(first).toEqual(second);
    expect(first).toEqual(['/_next/static/chunks/a.js', '/_next/static/chunks/b.js', '/_next/static/chunks/c.js']);
  });

  it('an empty list gives an empty list', () => {
    expect(buildPrecacheManifest([])).toEqual([]);
  });
});
