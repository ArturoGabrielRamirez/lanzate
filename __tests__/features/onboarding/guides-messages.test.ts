/**
 * Messages of `onboarding.guides` (first-time guidance, closing check of stage 5): es / en parity of the
 * whole tree. Same keys, same {placeholders} and <tags>, every text non-empty, no Markdown. Plus the keys
 * of the stage 5 and no leftovers of the old `onboarding.intro` / `onboarding.firstStore`.
 */

import { describe, expect, it } from 'bun:test';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else Object.assign(out, leaves(value, path));
  }
  return out;
}

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const tags = (text: string) => [...text.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort();

const esGuides = leaves(es.onboarding.guides as unknown as Tree);
const enGuides = leaves(en.onboarding.guides as unknown as Tree);

describe('onboarding.guides: es / en parity', () => {
  it('has something in it', () => {
    expect(Object.keys(esGuides).length).toBeGreaterThan(50);
  });

  it('the same keys in es and en (none missing, none extra)', () => {
    const onlyEs = Object.keys(esGuides).filter((key) => !(key in enGuides));
    const onlyEn = Object.keys(enGuides).filter((key) => !(key in esGuides));
    expect({ onlyEs, onlyEn }).toEqual({ onlyEs: [], onlyEn: [] });
  });

  it('every text is non-empty in both languages', () => {
    for (const [key, value] of Object.entries(esGuides)) {
      expect({ key, empty: value.trim() === '' }).toEqual({ key, empty: false });
      expect({ key, empty: (enGuides[key] ?? '').trim() === '' }).toEqual({ key, empty: false });
    }
  });

  it('same {placeholders} and <tags> in both languages', () => {
    for (const key of Object.keys(esGuides)) {
      expect({ key, p: placeholders(enGuides[key] ?? '') }).toEqual({ key, p: placeholders(esGuides[key]) });
      expect({ key, t: tags(enGuides[key] ?? '') }).toEqual({ key, t: tags(esGuides[key]) });
    }
  });

  it('no Markdown in any text (bold goes with <b> through t.rich)', () => {
    for (const [key, value] of Object.entries({ ...esGuides })) {
      expect({ key, md: /\*\*|__|`/.test(value) }).toEqual({ key, md: false });
      expect({ key, md: /\*\*|__|`/.test(enGuides[key] ?? '') }).toEqual({ key, md: false });
    }
  });
});

describe('stage 5 keys', () => {
  it('onboarding.guides.firstProduct: title, message and cta in es and en', () => {
    for (const messages of [es, en]) {
      expect(Object.keys(messages.onboarding.guides.firstProduct).sort()).toEqual(['cta', 'message', 'title']);
    }
  });

  it('products.ui: the two new empty-state keys exist in es and en', () => {
    for (const messages of [es, en]) {
      expect(typeof messages.products.ui.noProductsFirstTitle).toBe('string');
      expect(typeof messages.products.ui.noProductsFirstDescription).toBe('string');
    }
  });

  it('no leftovers of onboarding.intro / onboarding.firstStore (removed in stage 2A)', () => {
    for (const messages of [es, en]) {
      expect('intro' in messages.onboarding).toBe(false);
      expect('firstStore' in messages.onboarding).toBe(false);
    }
  });
});
