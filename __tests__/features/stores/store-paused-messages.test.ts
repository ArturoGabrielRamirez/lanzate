/**
 * Message keys of "Pause team operations" (settings reorganization, stage 2), es and en.
 *
 * The new keys exist, the old ones are gone (by full path), and `errors.store.disabled` keeps its key
 * but no longer says "deshabilitada" / "disabled". Other "disabled" keys are not part of this work and
 * must still exist.
 */
import { describe, expect, it } from 'bun:test';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: Tree | string };

function get(tree: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Tree)[part] : undefined), tree);
}

const locales = { es, en } as const;

describe.each(Object.entries(locales))('messages (%s)', (_name, messages) => {
  it.each([
    'store.settings.general.pauseTeam.label',
    'store.settings.general.pauseTeam.description',
    'store.header.pausedBadge',
    'store.header.pausedTooltip',
    'store.storeCard.pausedBadge',
    'store.storeCard.pausedTooltip',
    'errors.store.disabled',
  ])('has %s as a non-empty string', (path) => {
    const value = get(messages, path);
    expect(typeof value).toBe('string');
    expect((value as string).length).toBeGreaterThan(0);
  });

  it.each([
    'store.settings.general.isEnabled',
    'store.header.disabledBadge',
    'store.header.disabledTooltip',
    'store.storeCard.disabledBadge',
  ])('no longer has %s', (path) => {
    expect(get(messages, path)).toBeUndefined();
  });

  it('keeps the unrelated "disabled" keys', () => {
    expect(get(messages, 'storefront.checkout.branch.disabledTooltip')).toBeDefined();
    expect(get(messages, 'errors.cashRegisters.disabled')).toBeDefined();
    expect(get(messages, 'shortcuts.hintModes.disabled')).toBeDefined();
  });
});

describe('errors.store.disabled text', () => {
  it('es no longer says "deshabilitada" and talks about paused team operations', () => {
    const text = get(es, 'errors.store.disabled') as string;
    expect(text.toLowerCase()).not.toContain('deshabilitad');
    expect(text.toLowerCase()).toContain('pausa');
  });

  it('en no longer says "disabled" and talks about paused team operations', () => {
    const text = get(en, 'errors.store.disabled') as string;
    expect(text.toLowerCase()).not.toContain('disabled');
    expect(text.toLowerCase()).toContain('paused');
  });
});

describe('texts of the pause switch', () => {
  it('es: "Pausar operaciones del equipo" and the badges "pausada" / "Pausada"', () => {
    expect(get(es, 'store.settings.general.pauseTeam.label')).toBe('Pausar operaciones del equipo');
    expect(get(es, 'store.header.pausedBadge')).toBe('pausada');
    expect(get(es, 'store.storeCard.pausedBadge')).toBe('Pausada');
  });

  it('en: "Pause team operations" and the badges "paused" / "Paused"', () => {
    expect(get(en, 'store.settings.general.pauseTeam.label')).toBe('Pause team operations');
    expect(get(en, 'store.header.pausedBadge')).toBe('paused');
    expect(get(en, 'store.storeCard.pausedBadge')).toBe('Paused');
  });

  it('the compact StoreCard letter is "P" in both languages', () => {
    expect((get(es, 'store.storeCard.pausedBadge') as string).charAt(0).toUpperCase()).toBe('P');
    expect((get(en, 'store.storeCard.pausedBadge') as string).charAt(0).toUpperCase()).toBe('P');
  });
});
