/**
 * Smoke tests for buildFlyerLayout in generate-flyer.service.ts.
 *
 * Verifies that buildFlyerLayout applies WCAG-derived contentColor correctly:
 *  1. Dark primaryColor (#1a1a2e) → root backgroundColor is that color; all text is white
 *  2. Light primaryColor (#f0f0f0) → root backgroundColor is that color; all text is black
 *
 * Satori, @resvg/resvg-js, and node:fs are mocked so the test runs without the
 * font file, PNG renderer, or SVG engine.
 */

import { describe, expect, it, vi } from 'vitest';

// ─── Module mocks (must precede imports of the module under test) ─────────────

vi.mock('satori', () => ({
  default: vi.fn().mockResolvedValue('<svg></svg>'),
}));

vi.mock('@resvg/resvg-js', () => ({
  Resvg: vi.fn().mockImplementation(() => ({
    render: vi.fn().mockReturnValue({ asPng: vi.fn().mockReturnValue(Buffer.from('fake')) }),
  })),
}));

vi.mock('node:fs', () => ({
  readFileSync: vi.fn().mockReturnValue(Buffer.from('fake-font')),
}));

// ─── Imports after mocks ──────────────────────────────────────────────────────

import { buildFlyerLayout } from '@/features/sale-events/services/generate-flyer.service';
import type { FlyerStoreInfo, SaleEventWithProducts } from '@/features/sale-events/types';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeEvent(): SaleEventWithProducts {
  return {
    id: 'event-001',
    name: 'Verano 2026',
    discountType: SaleEventDiscountType.PERCENTAGE,
    value: { toNumber: () => 30 } as unknown as SaleEventWithProducts['value'],
    scope: SaleEventScope.ALL_STORE,
    saleEventProducts: [],
    bundle: null,
    startAt: new Date('2026-09-01'),
    endAt: null,
  } as unknown as SaleEventWithProducts;
}

function makeStore(primaryColor: string): FlyerStoreInfo {
  return {
    name: 'Mi Tienda',
    subdomain: 'mi-tienda',
    logoUrl: null,
    storeTheme: {
      primaryColor,
      backgroundColor: '#ffffff',
      textColor: '#111827',
      borderRadius: 'md',
      fontFamily: 'sans',
    },
  };
}

/**
 * Recursively collect all `style.color` values from a React element tree.
 * React.createElement returns plain JS objects — we traverse props.children.
 */
function collectColors(node: unknown): string[] {
  if (!node || typeof node !== 'object') return [];
  const element = node as Record<string, unknown>;
  const colors: string[] = [];

  const props = element.props as Record<string, unknown> | undefined;
  if (props) {
    const style = props.style as Record<string, unknown> | undefined;
    if (style?.color && typeof style.color === 'string') {
      colors.push(style.color);
    }

    const children = props.children;
    if (Array.isArray(children)) {
      children.forEach((child) => colors.push(...collectColors(child)));
    } else if (children) {
      colors.push(...collectColors(children));
    }
  }

  return colors;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('buildFlyerLayout — contentColor smoke tests', () => {
  it('1 — dark primaryColor: root backgroundColor is primaryColor; text colors are white', () => {
    const darkPrimary = '#1a1a2e';
    const element = buildFlyerLayout(makeEvent(), makeStore(darkPrimary), '', null);
    const root = element as unknown as { props: { style: { backgroundColor: string } } };

    // Root uses primaryColor as background
    expect(root.props.style.backgroundColor).toBe(darkPrimary);

    // All text color values should be white (#ffffff) or white with alpha for secondary hierarchy
    const colors = collectColors(element);
    expect(colors.length).toBeGreaterThan(0);
    colors.forEach((color) => {
      expect(['#ffffff', 'rgba(255,255,255,0.8)']).toContain(color);
    });
  });

  it('2 — light primaryColor: root backgroundColor is primaryColor; text colors are black', () => {
    const lightPrimary = '#f0f0f0';
    const element = buildFlyerLayout(makeEvent(), makeStore(lightPrimary), '', null);
    const root = element as unknown as { props: { style: { backgroundColor: string } } };

    // Root uses primaryColor as background
    expect(root.props.style.backgroundColor).toBe(lightPrimary);

    // All text color values should be black (#000000) or black with alpha for secondary hierarchy
    const colors = collectColors(element);
    expect(colors.length).toBeGreaterThan(0);
    colors.forEach((color) => {
      expect(['#000000', 'rgba(0,0,0,0.7)']).toContain(color);
    });
  });
});
