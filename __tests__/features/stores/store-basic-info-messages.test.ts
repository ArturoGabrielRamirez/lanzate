/**
 * Message keys of "Store details" (settings reorganization, stage 7), es and en.
 *
 * `store.settings.general.basicInfo.*` and `success.store.basicInfoUpdated` exist in both locales,
 * are non-empty strings, and the two locales have exactly the same keys under basicInfo.
 */
import { describe, expect, it } from 'bun:test';

import { STORE_SUCCESS_MESSAGES } from '@/features/stores/constants/messages';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: Tree | string };

function get(tree: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Tree)[part] : undefined), tree);
}

const BASIC_INFO_KEYS = ['title', 'description', 'nameLabel', 'descriptionLabel', 'save', 'saveSuccess', 'saveError'];

describe.each([
  ['es', es],
  ['en', en],
] as const)('messages (%s)', (_name, messages) => {
  it.each(BASIC_INFO_KEYS)('has store.settings.general.basicInfo.%s as a non-empty string', (key) => {
    const value = get(messages, `store.settings.general.basicInfo.${key}`);
    expect(typeof value).toBe('string');
    expect((value as string).length).toBeGreaterThan(0);
  });

  it('has success.store.basicInfoUpdated as a non-empty string', () => {
    const value = get(messages, 'success.store.basicInfoUpdated');
    expect(typeof value).toBe('string');
    expect((value as string).length).toBeGreaterThan(0);
  });

  it('keeps the sibling pauseTeam keys', () => {
    expect(typeof get(messages, 'store.settings.general.pauseTeam.label')).toBe('string');
    expect(typeof get(messages, 'store.settings.general.pauseTeam.description')).toBe('string');
  });
});

describe('es / en parity', () => {
  it('basicInfo has the same keys in both locales', () => {
    const esKeys = Object.keys(get(es, 'store.settings.general.basicInfo') as object).sort();
    const enKeys = Object.keys(get(en, 'store.settings.general.basicInfo') as object).sort();
    expect(enKeys).toEqual(esKeys);
    expect(esKeys).toEqual([...BASIC_INFO_KEYS].sort());
  });

  it('en is a translation, not a copy of es', () => {
    expect(get(en, 'store.settings.general.basicInfo.title')).not.toBe(get(es, 'store.settings.general.basicInfo.title'));
    expect(get(en, 'success.store.basicInfoUpdated')).not.toBe(get(es, 'success.store.basicInfoUpdated'));
  });

  it('the success constant points at the existing message key', () => {
    expect(STORE_SUCCESS_MESSAGES.BASIC_INFO_UPDATED).toBe('success.store.basicInfoUpdated');
  });

  it('the validation keys the card shows exist in both locales', () => {
    for (const path of ['validation.store.name.required', 'validation.store.name.max', 'validation.store.description.max']) {
      expect(typeof get(es, path)).toBe('string');
      expect(typeof get(en, path)).toBe('string');
    }
  });
});
