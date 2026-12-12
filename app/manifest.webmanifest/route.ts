import type { MetadataRoute } from 'next';

/**
 * Web app manifest of the private area (the installable app).
 *
 * It is a route handler instead of `app/manifest.ts` on purpose: the file convention links the manifest from
 * every page of the root layout, including the public storefront. Here only `(private)/layout.tsx` announces it
 * (`metadata.manifest`), so a storefront page is never offered as an installable "Lanzate" app.
 *
 * It has no translatable text: the browser reads it without a locale.
 *
 * Colors (hex of the CSS tokens in `app/globals.css`):
 * - theme_color: `--brand` is `oklch(0.68 0.18 35)`, drawn in the logo as #F96C4A (the coral of
 *   `public/brand/lanzate-icon-primary-white.svg`, the same color as the icon background).
 * - background_color: `--background` is `oklch(95.162% 0.0244 83.39)`, which converts to sRGB #F7EEDD.
 */
const MANIFEST_THEME_COLOR = '#F96C4A';
const MANIFEST_BACKGROUND_COLOR = '#F7EEDD';

const manifest: MetadataRoute.Manifest = {
  id: '/',
  name: 'Lanzate',
  short_name: 'Lanzate',
  start_url: '/dashboard',
  scope: '/',
  display: 'standalone',
  orientation: 'any',
  theme_color: MANIFEST_THEME_COLOR,
  background_color: MANIFEST_BACKGROUND_COLOR,
  icons: [
    { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/pwa/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

export function GET() {
  return new Response(JSON.stringify(manifest), {
    headers: { 'Content-Type': 'application/manifest+json' },
  });
}
