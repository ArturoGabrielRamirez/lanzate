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

import type { FlyerStoreInfo, FlyerStoreTheme, SaleEventWithProducts } from '@/features/sale-events/types';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';
import { getContrastTextColor, shiftColorLuminance } from '@/features/sale-events/utils/color-utils';

// ─── Font loading (cached at module scope — read once per server process) ─────

let fontBuffer: Buffer | null = null;

function getFontBuffer(): Buffer {
  if (!fontBuffer) {
    const fontPath = path.join(process.cwd(), 'public', 'fonts', 'Geist-Regular.ttf');
    fontBuffer = readFileSync(fontPath);
  }
  return fontBuffer;
}

// ─── Theme defaults ───────────────────────────────────────────────────────────

const DEFAULT_THEME: FlyerStoreTheme = {
  primaryColor: '#6366f1',
  backgroundColor: '#ffffff',
  textColor: '#111827',
  borderRadius: 'md',
  fontFamily: 'sans',
};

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
    const names = event.saleEventProducts.map((sep) => sep.product.name);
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

// ─── Helper: fetch logo as base64 data URI ────────────────────────────────────

async function fetchLogoDataUri(logoUrl: string): Promise<string | null> {
  try {
    const response = await fetch(logoUrl);
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    const contentType = response.headers.get('Content-Type') ?? 'image/png';
    const base64 = Buffer.from(buffer).toString('base64');
    return `data:${contentType};base64,${base64}`;
  } catch {
    return null;
  }
}

// ─── Flyer JSX Layout ─────────────────────────────────────────────────────────

export function buildFlyerLayout(
  event: SaleEventWithProducts,
  store: FlyerStoreInfo,
  tagline: string,
  logoDataUri: string | null,
): React.ReactElement {
  const theme = store.storeTheme ?? DEFAULT_THEME;
  const discountText = formatDiscountDisplay(event);
  const scopeLine = getScopeLineText(event);
  const dateRange = formatDateRange(event.startAt, event.endAt);
  const eventName = truncateName(event.name);
  const storeUrl = `${store.subdomain}.lanzate.com`;

  // Derive accessible text color from primary background using WCAG 2.1 luminance
  const contentColor = getContrastTextColor(theme.primaryColor);

  // Secondary text uses explicit alpha to convey visual hierarchy without opacity overrides
  const secondaryColor =
    contentColor === '#ffffff' ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.7)';

  // Decorative accent: lighten on dark backgrounds, darken on light backgrounds
  const accentColor =
    contentColor === '#ffffff'
      ? shiftColorLuminance(theme.primaryColor, +40)
      : shiftColorLuminance(theme.primaryColor, -40);

  return React.createElement(
    'div',
    {
      style: {
        width: 1080,
        height: 1080,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: theme.primaryColor,
        fontFamily: 'Geist',
        position: 'relative',
        overflow: 'hidden',
      },
    },
    // Decorative accent strip — geometric block below content layer
    React.createElement('div', {
      style: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 200,
        backgroundColor: accentColor,
        zIndex: 0,
      },
    }),
    // Content wrapper above decorative layer
    React.createElement(
      'div',
      {
        style: {
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          zIndex: 1,
          padding: 72,
        },
      },
      // ── Header: logo + store name ──────────────────────────────────────────
      React.createElement(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 20,
            marginBottom: 48,
          },
        },
        // Logo or fallback letter
        logoDataUri
          ? React.createElement('img', {
              src: logoDataUri,
              width: 80,
              height: 80,
              style: {
                borderRadius: 16,
                objectFit: 'contain',
                border: `3px solid ${contentColor}`,
              },
            })
          : React.createElement(
              'div',
              {
                style: {
                  width: 80,
                  height: 80,
                  borderRadius: 16,
                  backgroundColor: accentColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                },
              },
              React.createElement(
                'span',
                {
                  style: {
                    fontSize: 40,
                    color: contentColor,
                    fontWeight: 700,
                  },
                },
                store.name.charAt(0).toUpperCase(),
              ),
            ),
        // Store name
        React.createElement(
          'span',
          {
            style: {
              fontSize: 36,
              fontWeight: 700,
              color: contentColor,
            },
          },
          store.name,
        ),
      ),
      // ── Event name ─────────────────────────────────────────────────────────
      React.createElement(
        'div',
        {
          style: {
            fontSize: 48,
            fontWeight: 700,
            color: contentColor,
            marginBottom: 32,
            lineHeight: 1.2,
          },
        },
        eventName,
      ),
      // ── Discount display (large, prominent) ────────────────────────────────
      React.createElement(
        'div',
        {
          style: {
            fontSize: 120,
            fontWeight: 900,
            color: contentColor,
            lineHeight: 1,
            marginBottom: 32,
          },
        },
        discountText,
      ),
      // ── Date range ─────────────────────────────────────────────────────────
      React.createElement(
        'div',
        {
          style: {
            fontSize: 30,
            color: secondaryColor,
            marginBottom: scopeLine ? 16 : 24,
          },
        },
        dateRange,
      ),
      // ── Scope line (optional) ──────────────────────────────────────────────
      scopeLine
        ? React.createElement(
            'div',
            {
              style: {
                fontSize: 28,
                color: secondaryColor,
                marginBottom: 24,
              },
            },
            scopeLine,
          )
        : null,
      // ── Spacer ─────────────────────────────────────────────────────────────
      React.createElement('div', { style: { flex: 1 } }),
      // ── Tagline ────────────────────────────────────────────────────────────
      tagline
        ? React.createElement(
            'div',
            {
              style: {
                fontSize: 32,
                color: secondaryColor,
                fontStyle: 'italic',
                marginBottom: 24,
              },
            },
            tagline,
          )
        : null,
      // ── Footer: accent bar + store URL ─────────────────────────────────────
      React.createElement(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 16,
          },
        },
        React.createElement('div', {
          style: {
            width: 8,
            height: 40,
            backgroundColor: contentColor,
            borderRadius: 4,
          },
        }),
        React.createElement(
          'span',
          {
            style: {
              fontSize: 26,
              color: secondaryColor,
            },
          },
          storeUrl,
        ),
      ),
    ),
  );
}

// ─── Main service function ────────────────────────────────────────────────────

export async function generateFlyerService(
  event: SaleEventWithProducts,
  store: FlyerStoreInfo,
  tagline: string,
): Promise<Buffer> {
  // Dynamic imports for ESM-only modules
  const { default: satori } = await import('satori');
  const { Resvg } = await import('@resvg/resvg-js');

  // Fetch logo (if any) or fall back to letter placeholder
  const logoDataUri =
    store.logoUrl && store.logoUrl.trim() !== ''
      ? await fetchLogoDataUri(store.logoUrl)
      : null;

  // Build the JSX layout
  const element = buildFlyerLayout(event, store, tagline, logoDataUri);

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
