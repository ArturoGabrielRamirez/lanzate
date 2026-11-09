/**
 * Sales message keys — translation presence
 *
 * Every value in features/sales/constants/messages.ts is a next-intl key the
 * client passes to t(). A key missing from a locale shows the generic
 * "unexpected error" instead of the real reason (bajo "Órdenes y stock",
 * sales-full-audit-2026-10-28.md). This walks every constant object and checks
 * the key resolves to a string in es.json and en.json.
 */

import { describe, it, expect } from 'bun:test';

import * as salesMessages from '@/features/sales/constants/messages';
import enMessages from '@/messages/en.json';
import esMessages from '@/messages/es.json';

function resolveKey(messages: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>(
    (node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined),
    messages
  );
}

const LOCALES = { es: esMessages, en: enMessages } as const;

describe('sales message constants have translations', () => {
  it('ORDER_VALIDATION_MESSAGES resolves in es and en', () => {
    const missing: string[] = [];
    for (const [locale, messages] of Object.entries(LOCALES)) {
      for (const key of Object.values(salesMessages.ORDER_VALIDATION_MESSAGES)) {
        if (typeof resolveKey(messages, key) !== 'string') missing.push(`${locale}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('every other sales message constant resolves in es and en', () => {
    const missing: string[] = [];
    for (const [locale, messages] of Object.entries(LOCALES)) {
      for (const [name, group] of Object.entries(salesMessages)) {
        for (const key of Object.values(group as Record<string, string>)) {
          if (typeof resolveKey(messages, key) !== 'string') missing.push(`${locale}: ${name} → ${key}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
