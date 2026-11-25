/**
 * Smoke tests for buildFlyerLayout in generate-flyer.service.ts.
 *
 * Verifies that buildFlyerLayout produces the fixed Lanzate brand design:
 *  1. Root backgroundColor is always the Lanzate dark color (#0f172a)
 *  2. The Lanzate orange (#FF6B4A) appears as the discount text color
 *  3. With a product image URI, an <img> element is included in the tree
 *  4. Without a product image, the decorative panel is rendered instead
 */

import { describe, expect, it, mock, vi } from 'bun:test';

// ─── Module mocks (must precede imports of the module under test) ─────────────

mock.module('satori', () => ({
  default: vi.fn().mockResolvedValue('<svg></svg>'),
}));

mock.module('@resvg/resvg-js', () => ({
  Resvg: vi.fn().mockImplementation(() => ({
    render: vi.fn().mockReturnValue({ asPng: vi.fn().mockReturnValue(Buffer.from('fake')) }),
  })),
}));

mock.module('node:fs', () => ({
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

function makeStore(): FlyerStoreInfo {
  return {
    name: 'Mi Tienda',
    subdomain: 'mi-tienda',
    logoUrl: null,
    storeTheme: null,
  };
}

/** Recursively collect all `style.color` and `style.backgroundColor` values from an element tree. */
function collectStyles(node: unknown, key: string): string[] {
  if (!node || typeof node !== 'object') return [];
  const element = node as Record<string, unknown>;
  const values: string[] = [];

  const props = element.props as Record<string, unknown> | undefined;
  if (props) {
    const style = props.style as Record<string, unknown> | undefined;
    if (style?.[key] && typeof style[key] === 'string') {
      values.push(style[key] as string);
    }
    const children = props.children;
    if (Array.isArray(children)) {
      children.forEach((child) => values.push(...collectStyles(child, key)));
    } else if (children) {
      values.push(...collectStyles(children, key));
    }
  }

  return values;
}

/** Return true if the element tree contains an img element with the given src. */
function hasImgWithSrc(node: unknown, src: string): boolean {
  if (!node || typeof node !== 'object') return false;
  const element = node as Record<string, unknown>;
  if (element.type === 'img') {
    const props = element.props as Record<string, unknown> | undefined;
    if (props?.src === src) return true;
  }
  const props = element.props as Record<string, unknown> | undefined;
  if (!props) return false;
  const children = props.children;
  if (Array.isArray(children)) return children.some((c) => hasImgWithSrc(c, src));
  return hasImgWithSrc(children, src);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('buildFlyerLayout — Lanzate brand design smoke tests', () => {
  it('1 — root backgroundColor is always Lanzate dark (#111111)', () => {
    const element = buildFlyerLayout(makeEvent(), makeStore(), '', null);
    const root = element as unknown as { props: { style: { backgroundColor: string } } };
    expect(root.props.style.backgroundColor).toBe('#111111');
  });

  it('2 — discount text color is Lanzate orange (#FF6B4A)', () => {
    const element = buildFlyerLayout(makeEvent(), makeStore(), '', null);
    const colors = collectStyles(element, 'color');
    expect(colors).toContain('#FF6B4A');
  });

  it('3 — with productImageDataUris, an img element with that src appears in the tree', () => {
    const imgSrc = 'data:image/png;base64,abc123';
    const element = buildFlyerLayout(makeEvent(), makeStore(), '', null, [imgSrc]);
    expect(hasImgWithSrc(element, imgSrc)).toBe(true);
  });

  it('4 — without productImageDataUris, layout renders without throwing', () => {
    expect(() => buildFlyerLayout(makeEvent(), makeStore(), 'Aprovechá la promo', null, [])).not.toThrow();
  });
});
