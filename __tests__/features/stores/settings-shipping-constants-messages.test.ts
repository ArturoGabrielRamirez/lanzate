/**
 * Settings reorganization, stage 6a: route constant and message keys.
 *
 * - `STORE_SETTINGS_SECTIONS.SHIPPING === 'shipping'` and the other sections are unchanged
 *   (no extra shortcuts object, spec D7).
 * - `store.settings.shipping.title|description` exist in es and en, non-empty, and the English one is
 *   a real translation (differs from the Spanish).
 */
import { describe, expect, it } from 'bun:test';

import { STORE_SETTINGS_SECTIONS } from '@/features/stores/constants/routes';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: Tree | string };

function get(tree: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Tree)[part] : undefined), tree);
}

describe('STORE_SETTINGS_SECTIONS', () => {
  it('has SHIPPING = "shipping"', () => {
    expect(STORE_SETTINGS_SECTIONS.SHIPPING).toBe('shipping');
  });

  it('keeps the existing sections', () => {
    expect(STORE_SETTINGS_SECTIONS.GENERAL).toBe('general');
    expect(STORE_SETTINGS_SECTIONS.PAYMENTS).toBe('payments');
    expect(STORE_SETTINGS_SECTIONS.POS).toBe('pos');
    expect(STORE_SETTINGS_SECTIONS.ALERTS).toBe('alerts');
    expect(STORE_SETTINGS_SECTIONS.APPEARANCE).toBe('appearance');
  });

  it('section values are unique', () => {
    const values = Object.values(STORE_SETTINGS_SECTIONS);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe.each([
  ['es', es],
  ['en', en],
] as const)('messages (%s): store.settings.shipping', (_name, messages) => {
  it.each(['title', 'description'])('has %s as a non-empty string', (key) => {
    const value = get(messages, `store.settings.shipping.${key}`);
    expect(typeof value).toBe('string');
    expect((value as string).trim().length).toBeGreaterThan(0);
  });
});

describe('messages: es/en parity of store.settings.shipping', () => {
  it('same keys in both locales', () => {
    const keysOf = (m: unknown) => Object.keys(get(m, 'store.settings.shipping') as Tree).sort();
    expect(keysOf(en)).toEqual(keysOf(es));
  });

  it('the English text is translated, not copied', () => {
    expect(get(en, 'store.settings.shipping.title')).not.toBe(get(es, 'store.settings.shipping.title'));
    expect(get(en, 'store.settings.shipping.description')).not.toBe(get(es, 'store.settings.shipping.description'));
  });

  it('titles are "Envíos y límites" / "Shipping and limits"', () => {
    expect(get(es, 'store.settings.shipping.title')).toBe('Envíos y límites');
    expect(get(en, 'store.settings.shipping.title')).toBe('Shipping and limits');
  });
});
