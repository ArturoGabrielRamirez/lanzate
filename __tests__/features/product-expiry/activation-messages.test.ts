/**
 * Messages of the activation with initial lots
 *
 * Parity of keys and variables in general is __tests__/features/global/messages-parity.test.ts.
 * Here: the new keys exist in both languages, every message key of the constants resolves, the ICU
 * texts format with their values, and the rewritten productHasUntrackedStock no longer sends
 * people to "zero it out".
 */

import { describe, expect, it } from 'bun:test';
import { createTranslator } from 'next-intl';

import {
  INITIAL_LOT_ERROR_CODE_TO_MESSAGE,
  PRODUCT_EXPIRY_ERROR_MESSAGES,
  PRODUCT_EXPIRY_SUCCESS_MESSAGES,
} from '@/features/product-expiry/constants/messages';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

const NEW_ERROR_KEYS = [
  'productAlreadyTrackingExpiry',
  'initialLotsMissing',
  'initialLotsSumMismatch',
  'initialLotsUnexpected',
  'initialLotDateInvalid',
  'initialLotDateInPast',
  'initialLotsGapNotDeclarable',
  'initialLotsInvalidQuantity',
] as const;

type Dictionary = Record<string, unknown>;

function lookup(messages: Dictionary, dottedKey: string): unknown {
  return dottedKey.split('.').reduce<unknown>((node, part) => (node as Dictionary | undefined)?.[part], messages);
}

// Loosely typed on purpose: the keys under test are dynamic strings, not the generated key union
type LooseTranslator = (key: string, values?: Record<string, unknown>) => string;
const translators = {
  es: createTranslator({ locale: 'es', messages: es as Dictionary }) as unknown as LooseTranslator,
  en: createTranslator({ locale: 'en', messages: en as Dictionary }) as unknown as LooseTranslator,
};

describe('new activation messages exist in es and en', () => {
  it.each([...NEW_ERROR_KEYS])('errors.productExpiry.%s', (key) => {
    expect(typeof lookup(es, `errors.productExpiry.${key}`)).toBe('string');
    expect(typeof lookup(en, `errors.productExpiry.${key}`)).toBe('string');
    expect(lookup(es, `errors.productExpiry.${key}`)).not.toBe('');
    expect(lookup(en, `errors.productExpiry.${key}`)).not.toBe('');
  });

  it('success.productExpiry.expiryActivatedWithLots', () => {
    expect(typeof lookup(es, 'success.productExpiry.expiryActivatedWithLots')).toBe('string');
    expect(typeof lookup(en, 'success.productExpiry.expiryActivatedWithLots')).toBe('string');
  });

  // Not "every key of PRODUCT_EXPIRY_ERROR_MESSAGES": BATCH_ALREADY_REPORTED (before this work) points at
  // errors.productExpiry.batchAlreadyReported, which has no text in es.json or en.json (reported as a finding).
  it('every key of the activation (constants and code map) is a message in both languages', () => {
    const keys = [
      PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_ALREADY_TRACKING_EXPIRY,
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_MISSING,
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_SUM_MISMATCH,
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_UNEXPECTED,
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOT_DATE_INVALID,
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOT_DATE_IN_PAST,
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_GAP_NOT_DECLARABLE,
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_INVALID_QUANTITY,
      PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK,
      PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED,
      ...Object.values(INITIAL_LOT_ERROR_CODE_TO_MESSAGE),
      PRODUCT_EXPIRY_SUCCESS_MESSAGES.EXPIRY_ACTIVATED_WITH_LOTS,
    ];
    const missing = keys.filter((key) => typeof lookup(es, key) !== 'string' || typeof lookup(en, key) !== 'string');
    expect(missing).toEqual([]);
  });

  it('maps every validateInitialLots code to a message key', () => {
    expect(Object.keys(INITIAL_LOT_ERROR_CODE_TO_MESSAGE).sort()).toEqual(
      [
        'DATE_IN_PAST',
        'GAP_NOT_DECLARABLE',
        'INVALID_DATE',
        'INVALID_QUANTITY',
        'MISSING_LOTS',
        'NO_GAPS',
        'SUM_MISMATCH',
        'TOO_MANY_LOTS',
        'UNEXPECTED_LOT',
      ].sort(),
    );
  });
});

describe('ICU texts format with their values', () => {
  it('initialLotsSumMismatch fills {expected} and {received} (es and en)', () => {
    for (const locale of ['es', 'en'] as const) {
      const text = translators[locale]('errors.productExpiry.initialLotsSumMismatch', { expected: 6, received: 9 });
      expect(text).toContain('6');
      expect(text).toContain('9');
      expect(text).not.toContain('{');
    }
  });

  it('expiryActivatedWithLots: singular and plural of {lotsCreated} (es)', () => {
    const t = translators.es;
    const one = t('success.productExpiry.expiryActivatedWithLots', { lotsCreated: 1 });
    const many = t('success.productExpiry.expiryActivatedWithLots', { lotsCreated: 3 });
    expect(one).toContain('1 lote');
    expect(one).not.toContain('lotes');
    expect(many).toContain('3 lotes');
    expect(many).not.toContain('{');
    expect(many).not.toContain('#');
  });

  it('expiryActivatedWithLots: singular and plural of {lotsCreated} (en)', () => {
    const t = translators.en;
    const one = t('success.productExpiry.expiryActivatedWithLots', { lotsCreated: 1 });
    const many = t('success.productExpiry.expiryActivatedWithLots', { lotsCreated: 5 });
    expect(one).toContain('1 batch was created');
    expect(many).toContain('5 batches were created');
    expect(many).not.toContain('#');
  });
});

describe('productHasUntrackedStock and the gap-not-declarable text', () => {
  it('no longer tells people to adjust the stock to zero', () => {
    expect(String(lookup(es, 'errors.productExpiry.productHasUntrackedStock')).toLowerCase()).not.toContain('a cero');
    expect(String(lookup(en, 'errors.productExpiry.productHasUntrackedStock')).toLowerCase()).not.toContain('zero');
  });

  it('points at the product detail', () => {
    expect(String(lookup(es, 'errors.productExpiry.productHasUntrackedStock'))).toContain('detalle del producto');
    expect(String(lookup(en, 'errors.productExpiry.productHasUntrackedStock')).toLowerCase()).toContain('product detail');
  });

  it('initialLotsGapNotDeclarable sends to "Ajustar stock", never to "Igualar a los lotes"', () => {
    const textEs = String(lookup(es, 'errors.productExpiry.initialLotsGapNotDeclarable'));
    const textEn = String(lookup(en, 'errors.productExpiry.initialLotsGapNotDeclarable'));
    expect(textEs).toContain('Ajustá el stock');
    expect(textEs.toLowerCase()).not.toContain('igualar');
    expect(textEn.toLowerCase()).toContain('adjust the stock');
    expect(textEn.toLowerCase()).not.toContain('reconcile');
  });
});
