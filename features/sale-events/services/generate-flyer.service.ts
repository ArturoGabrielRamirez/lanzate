/**
 * Generate Flyer Service
 *
 * Server-side PNG flyer generation for sale events.
 * Pipeline: JSX layout → Satori (SVG) → @resvg/resvg-js (PNG Buffer).
 *
 * Exported helper functions (formatDiscountDisplay, getScopeLineText, truncateName)
 * are also used in unit tests to verify layout logic without running Satori or resvg.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import React from 'react';

import { BRAND_LOGO_RELATIVE_PATH } from '@/features/global/constants/brand-assets.constants';
import type { FlyerStoreInfo, SaleEventWithProducts } from '@/features/sale-events/types';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';
import { describeSaleEventTargets, getSaleEventTargetsForDisplay } from '@/features/sale-events/utils/describe-sale-event-targets';

// ─── Font loading (cached at module scope — read once per server process) ─────

let fontBuffer: Buffer | null = null;

function getFontBuffer(): Buffer {
  if (!fontBuffer) {
    const fontPath = path.join(process.cwd(), 'public', 'fonts', 'Geist-Regular.ttf');
    fontBuffer = readFileSync(fontPath);
  }
  return fontBuffer;
}

let lanzateLogoDataUri: string | null | undefined;

function getLanzateLogoDataUri(): string | null {
  if (lanzateLogoDataUri !== undefined) return lanzateLogoDataUri;
  try {
    const logoPath = path.join(process.cwd(), 'public', BRAND_LOGO_RELATIVE_PATH);
    const buffer = readFileSync(logoPath);
    lanzateLogoDataUri = `data:image/png;base64,${buffer.toString('base64')}`;
  } catch {
    lanzateLogoDataUri = null;
  }
  return lanzateLogoDataUri;
}

// ─── Lanzate brand colors (fixed design) ─────────────────────────────────────

const LZ_DARK = '#111111';
const LZ_PANEL = '#1e1e1e';
const LZ_ORANGE = '#FF6B4A';
const LZ_WHITE = '#ffffff';
const LZ_SECONDARY = 'rgba(255,255,255,0.65)';
const LZ_MUTED = 'rgba(255,255,255,0.45)';

// ─── Helper: truncate long names ──────────────────────────────────────────────

export function truncateName(name: string, maxLen = 40): string {
  if (name.length <= maxLen) return name;
  return name.slice(0, maxLen) + '…';
}

// ─── Helper: format discount display ─────────────────────────────────────────

export function formatDiscountDisplay(event: SaleEventWithProducts): string {
  const value =
    typeof event.value === 'object' && 'toNumber' in event.value
      ? (event.value as { toNumber: () => number }).toNumber()
      : Number(event.value);

  const formatted = value.toLocaleString('es-AR');
  switch (event.discountType) {
    case SaleEventDiscountType.PERCENTAGE:
      return `${value}% OFF`;
    case SaleEventDiscountType.FIXED_PRICE:
      return `$ ${formatted}`;
    case SaleEventDiscountType.COMBO_PRICE:
      return `$ ${formatted}`;
    default:
      return `$ ${formatted}`;
  }
}

// ─── Helper: product scope line text ─────────────────────────────────────────

export function getScopeLineText(event: SaleEventWithProducts): string {
  if (event.scope === SaleEventScope.ALL_STORE) {
    return '';
  }

  if (event.scope === SaleEventScope.SPECIFIC_PRODUCTS) {
    // Whole products by name, picked variants as "Remera · Rojo / M" (point 10)
    const names = describeSaleEventTargets(getSaleEventTargetsForDisplay(event));
    if (names.length <= 3) {
      return names.join(' + ');
    }
    return 'En productos seleccionados';
  }

  if (event.scope === SaleEventScope.BUNDLE && event.bundle) {
    return truncateName(event.bundle.name);
  }

  return '';
}

// ─── Helper: format date range ────────────────────────────────────────────────

function formatDateRange(startAt: Date | string, endAt: Date | string | null): string {
  const start = new Date(startAt).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'short',
  });

  if (!endAt) return `Desde ${start}`;

  const end = new Date(endAt).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'short',
  });

  return `${start} – ${end}`;
}

// ─── Helper: fetch any remote image as base64 data URI ───────────────────────

async function fetchImageDataUri(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    const contentType = response.headers.get('Content-Type') ?? 'image/png';
    const base64 = Buffer.from(buffer).toString('base64');
    return `data:${contentType};base64,${base64}`;
  } catch {
    return null;
  }
}

// ─── Helper: render 1–4 product images as a grid ─────────────────────────────
// totalImages: real product count (may exceed images.length if some had no image URL)
// When totalImages > 4 the 4th cell shows the image dimmed with a "+N" badge

function renderImageGrid(images: string[], totalImages: number, width: number, height: number): React.ReactElement {
  const GAP = 8;
  const halfW = Math.floor((width - GAP) / 2);
  const halfH = Math.floor((height - GAP) / 2);
  const imgStyle = { borderRadius: 12, objectFit: 'cover' as const };

  if (images.length === 1) {
    return React.createElement('img', {
      src: images[0], width, height,
      style: { borderRadius: 24, objectFit: 'cover' },
    });
  }

  if (images.length === 2) {
    // Stack vertically: each image ~400×374, much better ratio than side-by-side (196×764)
    return React.createElement(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: GAP, width, height } },
      React.createElement('img', { src: images[0], width, height: halfH, style: imgStyle }),
      React.createElement('img', { src: images[1], width, height: halfH, style: imgStyle }),
    );
  }

  if (images.length === 3) {
    return React.createElement(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: GAP, width, height } },
      React.createElement('img', { src: images[0], width, height: halfH, style: imgStyle }),
      React.createElement(
        'div',
        { style: { display: 'flex', flexDirection: 'row', gap: GAP } },
        React.createElement('img', { src: images[1], width: halfW, height: halfH, style: imgStyle }),
        React.createElement('img', { src: images[2], width: halfW, height: halfH, style: imgStyle }),
      ),
    );
  }

  // 4+ images: 2×2 grid (first 4 rendered, +N badge on last cell if more exist)
  const four = images.slice(0, 4);
  const showOverlay = totalImages > 4 && !!four[3];
  const extraCount = totalImages - 3;

  const cell4 = four[3]
    ? showOverlay
      ? React.createElement(
          'div',
          { style: { display: 'flex', position: 'relative', width: halfW, height: halfH } },
          React.createElement('img', {
            src: four[3], width: halfW, height: halfH,
            style: { ...imgStyle, position: 'absolute', top: 0, left: 0 },
          }),
          React.createElement(
            'div',
            {
              style: {
                display: 'flex',
                position: 'absolute',
                top: 0, left: 0,
                width: halfW, height: halfH,
                borderRadius: 12,
                backgroundColor: 'rgba(0,0,0,0.65)',
                alignItems: 'center',
                justifyContent: 'center',
              },
            },
            React.createElement(
              'span',
              { style: { fontSize: 56, fontWeight: 700, color: LZ_WHITE } },
              `+${extraCount}`,
            ),
          ),
        )
      : React.createElement('img', { src: four[3], width: halfW, height: halfH, style: imgStyle })
    : React.createElement('div', { style: { display: 'flex', width: halfW, height: halfH } });

  return React.createElement(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: GAP, width, height } },
    React.createElement(
      'div',
      { style: { display: 'flex', flexDirection: 'row', gap: GAP } },
      React.createElement('img', { src: four[0], width: halfW, height: halfH, style: imgStyle }),
      React.createElement('img', { src: four[1], width: halfW, height: halfH, style: imgStyle }),
    ),
    React.createElement(
      'div',
      { style: { display: 'flex', flexDirection: 'row', gap: GAP } },
      React.createElement('img', { src: four[2], width: halfW, height: halfH, style: imgStyle }),
      cell4,
    ),
  );
}

// ─── Flyer JSX Layout (Lanzate brand, split design) ──────────────────────────
//
// Fixed 1080×1080 layout:
//   Header (160px): store logo + name  |  lanzate badge
//   Content (820px): left text (600px) | right image or panel (480px)
//   Footer  (100px): orange bar + store URL

export function buildFlyerLayout(
  event: SaleEventWithProducts,
  store: FlyerStoreInfo,
  tagline: string,
  logoDataUri: string | null,
  productImageDataUris: string[] = [],
  totalProductImages?: number,
  lanzateLogoUri?: string | null,
): React.ReactElement {
  const discountText = formatDiscountDisplay(event);
  const scopeLine = getScopeLineText(event);
  const dateRange = formatDateRange(event.startAt, event.endAt);
  const eventName = truncateName(event.name);
  const storeUrl = `${store.subdomain}.lanzate.com`;

  return React.createElement(
    'div',
    {
      style: {
        width: 1080,
        height: 1080,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: LZ_DARK,
        fontFamily: 'Geist',
      },
    },

    // ── Header (160px) ─────────────────────────────────────────────────────
    React.createElement(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 160,
          paddingTop: 48,
          paddingRight: 64,
          paddingBottom: 24,
          paddingLeft: 64,
        },
      },
      // Left: store logo + name
      React.createElement(
        'div',
        { style: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 20 } },
        logoDataUri
          ? React.createElement('img', {
              src: logoDataUri,
              width: 72,
              height: 72,
              style: { borderRadius: 14, objectFit: 'contain' },
            })
          : React.createElement(
              'div',
              {
                style: {
                  width: 72,
                  height: 72,
                  borderRadius: 14,
                  backgroundColor: LZ_ORANGE,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                },
              },
              React.createElement(
                'span',
                { style: { fontSize: 36, color: LZ_WHITE, fontWeight: 700 } },
                store.name.charAt(0).toUpperCase(),
              ),
            ),
        React.createElement(
          'span',
          { style: { fontSize: 32, fontWeight: 700, color: LZ_WHITE } },
          store.name,
        ),
      ),
      // Right: Lanzate brand badge
      React.createElement(
        'div',
        {
          style: {
            display: 'flex',
            backgroundColor: 'rgba(255,107,74,0.15)',
            borderRadius: 100,
            paddingTop: 8,
            paddingBottom: 8,
            paddingLeft: 20,
            paddingRight: 20,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: 'rgba(255,107,74,0.35)',
          },
        },
        React.createElement(
          'span',
          { style: { fontSize: 20, fontWeight: 700, color: LZ_ORANGE } },
          'lanzate',
        ),
      ),
    ),

    // ── Content row (820px) ────────────────────────────────────────────────
    React.createElement(
      'div',
      { style: { display: 'flex', flexDirection: 'row', flexGrow: 1 } },

      // Left panel: text (600px)
      React.createElement(
        'div',
        {
          style: {
            width: 600,
            display: 'flex',
            flexDirection: 'column',
            paddingTop: 28,
            paddingRight: 40,
            paddingBottom: 28,
            paddingLeft: 64,
          },
        },
        // Event name
        React.createElement(
          'div',
          { style: { display: 'flex', fontSize: 40, fontWeight: 700, color: LZ_WHITE, marginBottom: 28 } },
          eventName,
        ),
        // Discount — big, Lanzate orange
        React.createElement(
          'div',
          { style: { display: 'flex', fontSize: 100, fontWeight: 700, color: LZ_ORANGE, lineHeight: 1, marginBottom: 24 } },
          discountText,
        ),
        // Date range
        React.createElement(
          'div',
          { style: { display: 'flex', fontSize: 26, color: LZ_SECONDARY, marginBottom: scopeLine ? 12 : 0 } },
          dateRange,
        ),
        // Scope line (optional)
        scopeLine
          ? React.createElement(
              'div',
              { style: { display: 'flex', fontSize: 24, color: LZ_SECONDARY } },
              scopeLine,
            )
          : null,
        // Spacer
        React.createElement('div', { style: { display: 'flex', flexGrow: 1 } }),
        // Tagline
        tagline
          ? React.createElement(
              'div',
              { style: { display: 'flex', fontSize: 24, color: LZ_MUTED } },
              tagline,
            )
          : null,
      ),

      // Right panel: product image or decorative (480px)
      React.createElement(
        'div',
        {
          style: {
            width: 480,
            display: 'flex',
            alignItems: 'stretch',
            backgroundColor: LZ_PANEL,
            paddingTop: 28,
            paddingRight: 56,
            paddingBottom: 28,
            paddingLeft: 24,
          },
        },
        productImageDataUris.length > 0
          ? renderImageGrid(productImageDataUris, totalProductImages ?? productImageDataUris.length, 400, 764)
          : React.createElement(
              'div',
              {
                style: {
                  flexGrow: 1,
                  borderRadius: 24,
                  backgroundColor: 'rgba(255,107,74,0.07)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderStyle: 'solid',
                  borderColor: 'rgba(255,107,74,0.18)',
                },
              },
              logoDataUri
                ? React.createElement('img', {
                    src: logoDataUri,
                    width: 260,
                    height: 260,
                    style: { borderRadius: 24, objectFit: 'contain' },
                  })
                : React.createElement(
                    'div',
                    {
                      style: {
                        display: 'flex',
                        width: 200,
                        height: 200,
                        borderRadius: 100,
                        backgroundColor: LZ_ORANGE,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                    },
                    React.createElement(
                      'span',
                      { style: { fontSize: 96, fontWeight: 700, color: LZ_WHITE } },
                      store.name.charAt(0).toUpperCase(),
                    ),
                  ),
            ),
      ),
    ),

    // ── Footer (100px) ─────────────────────────────────────────────────────
    React.createElement(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 16,
          height: 100,
          paddingTop: 20,
          paddingRight: 64,
          paddingBottom: 48,
          paddingLeft: 64,
        },
      },
      React.createElement('div', {
        style: { display: 'flex', width: 6, height: 32, backgroundColor: LZ_ORANGE, borderRadius: 3 },
      }),
      React.createElement(
        'span',
        { style: { fontSize: 24, color: LZ_SECONDARY } },
        storeUrl,
      ),
      React.createElement('div', { style: { display: 'flex', flexGrow: 1 } }),
      lanzateLogoUri
        ? React.createElement('img', {
            src: lanzateLogoUri,
            width: 44,
            height: 44,
            style: { borderRadius: 8, opacity: 0.75 },
          })
        : null,
    ),
  );
}

// ─── Main service function ────────────────────────────────────────────────────

export async function generateFlyerService(
  event: SaleEventWithProducts,
  store: FlyerStoreInfo,
  tagline: string,
  productImageUrls: string[] = [],
): Promise<Buffer> {
  // Dynamic imports for ESM-only modules
  const { default: satori } = await import('satori');
  const { Resvg } = await import('@resvg/resvg-js');

  // Fetch store logo and up to 4 product images concurrently (total drives overlay count)
  const totalProductImages = productImageUrls.length;
  const urlsToFetch = productImageUrls.slice(0, 4);
  const [logoDataUri, ...rawProductUris] = await Promise.all([
    store.logoUrl?.trim() ? fetchImageDataUri(store.logoUrl) : Promise.resolve(null),
    ...urlsToFetch.filter((u) => u?.trim()).map((url) => fetchImageDataUri(url)),
  ]);
  const productImageDataUris = rawProductUris.filter((uri): uri is string => uri !== null);

  // Build the JSX layout
  const element = buildFlyerLayout(event, store, tagline, logoDataUri, productImageDataUris, totalProductImages, getLanzateLogoDataUri());

  // Render to SVG with Satori
  const svg = await satori(element, {
    width: 1080,
    height: 1080,
    fonts: [
      {
        name: 'Geist',
        data: getFontBuffer(),
        weight: 400,
        style: 'normal',
      },
    ],
  });

  // Convert SVG to PNG with @resvg/resvg-js
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1080 },
  });
  const rendered = resvg.render();
  const pngBuffer = rendered.asPng();

  return Buffer.from(pngBuffer);
}
