/**
 * Message keys of stage 5 (settings reorganization): `store.marketplace.accountDashboard.backToPayments`,
 * `notConnected` and `goToPayments` exist in es and en, are non-empty strings, differ between the two
 * languages, and the existing keys of the namespace are still there. Also: es and en have the same set
 * of keys under `accountDashboard`.
 */

import { describe, expect, it } from 'bun:test';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

const NEW_KEYS = ['backToPayments', 'notConnected', 'goToPayments'] as const;

function flatKeys(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flatKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('store.marketplace.accountDashboard: claves de la etapa 5', () => {
  for (const key of NEW_KEYS) {
    it(`${key}: existe en es y en en, con texto, y distinto entre idiomas`, () => {
      const esText = (es.store.marketplace.accountDashboard as Record<string, unknown>)[key];
      const enText = (en.store.marketplace.accountDashboard as Record<string, unknown>)[key];
      expect(typeof esText).toBe('string');
      expect(typeof enText).toBe('string');
      expect((esText as string).trim().length).toBeGreaterThan(0);
      expect((enText as string).trim().length).toBeGreaterThan(0);
      expect(esText).not.toBe(enText);
    });
  }

  it('los textos nombran "Cobros" / "Payments"', () => {
    expect(es.store.marketplace.accountDashboard.backToPayments).toContain('Cobros');
    expect(es.store.marketplace.accountDashboard.goToPayments).toContain('Cobros');
    expect(en.store.marketplace.accountDashboard.backToPayments).toContain('Payments');
    expect(en.store.marketplace.accountDashboard.goToPayments).toContain('Payments');
  });

  it('es y en tienen el mismo conjunto de claves bajo accountDashboard', () => {
    expect(flatKeys(en.store.marketplace.accountDashboard).sort()).toEqual(flatKeys(es.store.marketplace.accountDashboard).sort());
  });

  it('las claves de la etapa conviven con las anteriores (title, balanceCard)', () => {
    for (const messagesOf of [es, en]) {
      expect(typeof messagesOf.store.marketplace.accountDashboard.title).toBe('string');
      expect(typeof messagesOf.store.marketplace.accountDashboard.balanceCard.title).toBe('string');
    }
  });
});
