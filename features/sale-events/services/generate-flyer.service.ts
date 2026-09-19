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

import type { SaleEventWithProducts } from '@/features/sale-events/types';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface StoreTheme {
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  borderRadius: string;
  fontFamily: string;
}

interface StoreInfo {
  name: string;
  subdomain: string;
  logoUrl: string | null;
  storeTheme: StoreTheme | null;
}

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

const DEFAULT_THEME: StoreTheme = {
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

function buildFlyerLayout(
  event: SaleEventWithProducts,
  store: StoreInfo,
  tagline: string,
  logoDataUri: string | null,
): React.ReactElement {
  const theme = store.storeTheme ?? DEFAULT_THEME;
  const discountText = formatDiscountDisplay(event);
  const scopeLine = getScopeLineText(event);
  const dateRange = formatDateRange(event.startAt, event.endAt);
  const eventName = truncateName(event.name);
  const storeUrl = `${store.subdomain}.lanzate.com`;

  // Background color with overlay gradient for legibility
  const overlayGradient = `linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.05) 40%, rgba(0,0,0,0.12) 80%, rgba(0,0,0,0.4) 100%)`;

  return React.createElement(
    'div',
    {
      style: {
        width: 1080,
        height: 1080,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: theme.backgroundColor,
        fontFamily: 'Geist',
        position: 'relative',
        overflow: 'hidden',
      },
    },
    // Overlay gradient for legibility
    React.createElement('div', {
      style: {
        position: 'absolute',
        inset: 0,
        background: overlayGradient,
        zIndex: 1,
      },
    }),
    // Content wrapper above overlay
    React.createElement(
      'div',
      {
        style: {
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          zIndex: 2,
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
                border: `3px solid ${theme.primaryColor}`,
              },
            })
          : React.createElement(
              'div',
              {
                style: {
                  width: 80,
                  height: 80,
                  borderRadius: 16,
                  backgroundColor: theme.primaryColor,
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
                    color: '#ffffff',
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
              color: theme.textColor,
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
            color: theme.textColor,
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
            color: theme.primaryColor,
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
            color: theme.textColor,
            opacity: 0.75,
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
                color: theme.textColor,
                opacity: 0.85,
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
                color: theme.textColor,
                fontStyle: 'italic',
                marginBottom: 24,
                opacity: 0.9,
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
            backgroundColor: theme.primaryColor,
            borderRadius: 4,
          },
        }),
        React.createElement(
          'span',
          {
            style: {
              fontSize: 26,
              color: theme.textColor,
              opacity: 0.75,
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
  store: StoreInfo,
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
