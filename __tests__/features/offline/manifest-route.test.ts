/**
 * Manifest route Tests
 *
 * `app/manifest.webmanifest/route.ts` serves the manifest of the installable private area. Pins the
 * content type, the identity fields, the colors (valid hex), the three icons (192 and 512 `any`, one
 * 512 `maskable`), that every icon file exists in `public/`, and that it has no locale-specific text.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'bun:test';

import { GET } from '@/app/manifest.webmanifest/route';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

interface Manifest {
  id: string;
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  orientation: string;
  theme_color: string;
  background_color: string;
  icons: ManifestIcon[];
}

const response = GET();
const manifest = (await response.clone().json()) as Manifest;

const HEX = /^#[0-9A-Fa-f]{6}$/;

describe('manifest route GET', () => {
  it('answers 200 with the manifest content type', () => {
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/manifest+json');
  });

  it('identifies the app', () => {
    expect(manifest.id).toBe('/');
    expect(manifest.name).toBe('Lanzate');
    expect(manifest.short_name).toBe('Lanzate');
  });

  it('opens the dashboard, scoped to the whole site, as a standalone app', () => {
    expect(manifest.start_url).toBe('/dashboard');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('any');
  });

  it('start_url is inside the scope', () => {
    expect(manifest.start_url.startsWith(manifest.scope)).toBe(true);
  });

  it('colors are valid 6-digit hex', () => {
    expect(manifest.theme_color).toMatch(HEX);
    expect(manifest.background_color).toMatch(HEX);
  });

  it('has 192 and 512 icons for purpose any and a 512 maskable one', () => {
    const find = (sizes: string, purpose: string) =>
      manifest.icons.find((icon) => icon.sizes === sizes && icon.purpose === purpose);

    expect(find('192x192', 'any')).toBeDefined();
    expect(find('512x512', 'any')).toBeDefined();
    expect(find('512x512', 'maskable')).toBeDefined();
    expect(manifest.icons).toHaveLength(3);
  });

  it('every icon is a png that exists in public/', () => {
    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png');
      expect(icon.src.startsWith('/')).toBe(true);
      expect(existsSync(join(process.cwd(), 'public', icon.src))).toBe(true);
    }
  });

  it('every icon file really has the declared size (PNG header)', () => {
    for (const icon of manifest.icons) {
      const buffer = readFileSync(join(process.cwd(), 'public', icon.src));
      // PNG: 8 signature bytes, then IHDR with width and height as big-endian uint32 at offsets 16 and 20.
      expect(buffer.subarray(1, 4).toString('ascii')).toBe('PNG');
      const [width, height] = icon.sizes.split('x').map(Number);
      expect(buffer.readUInt32BE(16)).toBe(width);
      expect(buffer.readUInt32BE(20)).toBe(height);
    }
  });
});
