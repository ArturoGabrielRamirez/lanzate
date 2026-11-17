/**
 * Supplier payment texts — Unit Tests (cash registers stage 16, spec §4.8, §4.13)
 *
 * Without a database; the messages are the real `es.json` / `en.json`:
 * - `store.cashRegisters.supplierPayments.*`, and the two keys of the register
 *   row, have the same keys and the same placeholders in both languages;
 * - every translation key the five new components read exists in both;
 * - the four new activity-log actions have text in both languages;
 * - every error and success constant of the stage resolves in both languages;
 * - the `SUPPLIER_PAYMENT_DIFFERENCE` alert reads the supplier and the signed
 *   difference (and survives a payload without supplier).
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'bun:test';
import { createTranslator } from 'next-intl';

import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { ACTIVITY_ACTIONS } from '@/features/global/constants/activity-log.constants';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { NotificationTypesTranslator } from '@/features/notifications/types/notification.types';
import { formatCashRegisterAlertMessage } from '@/features/notifications/utils/format-cash-register-alert-message';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...leaves(value, path) };
  }, {});
}

function lookup(messages: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages);
}

const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\w+)(?:,|\})/g)].map((match) => match[1]))].sort();

describe('store.cashRegisters.supplierPayments: es and en match', () => {
  const esLeaves = leaves(es.store.cashRegisters.supplierPayments as Tree);
  const enLeaves = leaves(en.store.cashRegisters.supplierPayments as Tree);

  it('has texts (the block is not empty) and the same keys in both languages', () => {
    expect(Object.keys(esLeaves).length).toBeGreaterThan(30);
    expect(Object.keys(enLeaves).sort()).toEqual(Object.keys(esLeaves).sort());
  });

  it('every key uses the same placeholders in both languages', () => {
    for (const key of Object.keys(esLeaves)) {
      expect({ key, placeholders: placeholders(enLeaves[key]) }).toEqual({ key, placeholders: placeholders(esLeaves[key]) });
    }
  });

  it('no text is empty', () => {
    for (const [key, text] of [...Object.entries(esLeaves), ...Object.entries(enLeaves)]) expect({ key, empty: text.trim() === '' }).toEqual({ key, empty: false });
  });

  it('the register row has the "reservados" line and the assign aria in both languages', () => {
    for (const messages of [es, en]) {
      expect(typeof messages.store.cashRegisters.row.reserved).toBe('string');
      expect(messages.store.cashRegisters.row.reserved).toContain('{amount}');
      expect(messages.store.cashRegisters.row.assignSupplierPaymentAria).toContain('{name}');
      expect(typeof messages.store.cashRegisters.actions.assignSupplierPayment).toBe('string');
    }
  });
});

describe('every key the supplier payment components read exists in es and en', () => {
  const COMPONENTS = [
    'pending-supplier-payments-list',
    'pay-supplier-payment-dialog',
    'supplier-payment-form-dialog',
    'cancel-supplier-payment-dialog',
    'supplier-payments-table',
  ];

  for (const component of COMPONENTS) {
    it(`${component}.tsx`, () => {
      const source = readFileSync(join(process.cwd(), `features/cash-registers/components/supplier-payments/${component}.tsx`), 'utf8');
      const translators = [...source.matchAll(/const (\w+) = useTranslations\(([^)]*)\)/g)].map((match) => ({
        name: match[1],
        namespace: match[2].replace(/['"]/g, '').trim(),
      }));
      expect(translators.length).toBeGreaterThan(0);

      for (const { name, namespace } of translators) {
        for (const call of source.matchAll(new RegExp(`\\b${name}\\(\\s*'([\\w.]+)'`, 'g'))) {
          const path = namespace ? `${namespace}.${call[1]}` : call[1];
          for (const [language, messages] of [['es', es], ['en', en]] as const) {
            expect({ language, path, found: typeof lookup(messages, path) }).toEqual({ language, path, found: 'string' });
          }
        }
      }
    });
  }
});

describe('the four new activity-log actions have text in es and en', () => {
  const NEW_ACTIONS = [
    ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_ASSIGNED,
    ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_UPDATED,
    ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_PAID,
    ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_CANCELLED,
  ];

  it('the constants are the four names', () => {
    expect(NEW_ACTIONS).toEqual([
      'CASH_SUPPLIER_PAYMENT_ASSIGNED',
      'CASH_SUPPLIER_PAYMENT_UPDATED',
      'CASH_SUPPLIER_PAYMENT_PAID',
      'CASH_SUPPLIER_PAYMENT_CANCELLED',
    ]);
  });

  for (const action of NEW_ACTIONS) {
    it(`${action}: a non-empty text in both languages`, () => {
      for (const messages of [es, en]) {
        const text = (messages.activityLog.actions as Record<string, string>)[action];
        expect(typeof text).toBe('string');
        expect(text.trim().length).toBeGreaterThan(3);
      }
    });
  }

  it('every ACTIVITY_ACTIONS value of cash registers has its text in both languages (none was left out)', () => {
    for (const action of Object.values(ACTIVITY_ACTIONS).filter((value) => value.startsWith('CASH_'))) {
      expect({ action, es: typeof (es.activityLog.actions as Record<string, string>)[action] }).toEqual({ action, es: 'string' });
      expect({ action, en: typeof (en.activityLog.actions as Record<string, string>)[action] }).toEqual({ action, en: 'string' });
    }
  });
});

describe('the error and success constants of the stage resolve in both languages', () => {
  const ERRORS = [
    CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND,
    CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING,
    CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_SHIFT_REQUIRED,
    CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_REGISTER_ARCHIVED,
  ];
  const SUCCESSES = [
    CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_PAYMENT_ASSIGNED,
    CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_PAYMENT_UPDATED,
    CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_PAYMENT_PAID,
    CASH_REGISTERS_SUCCESS_MESSAGES.SUPPLIER_PAYMENT_CANCELLED,
  ];

  for (const key of [...ERRORS, ...SUCCESSES]) {
    it(key, () => {
      expect(typeof lookup(es, key)).toBe('string');
      expect(typeof lookup(en, key)).toBe('string');
    });
  }

  it('the archived-register error tells to correct it with a contrary movement', () => {
    expect(lookup(es, CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_REGISTER_ARCHIVED) as string).toContain('archivada');
    expect(lookup(es, CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_REGISTER_ARCHIVED) as string).toContain('movimiento contrario');
  });
});

describe('SUPPLIER_PAYMENT_DIFFERENCE alert text', () => {
  const translator = (locale: 'es' | 'en'): NotificationTypesTranslator =>
    createTranslator({
      locale,
      messages: locale === 'es' ? es : en,
      namespace: 'global.accountNotifications.types',
    }) as unknown as NotificationTypesTranslator;

  const payload = {
    kind: 'SUPPLIER_PAYMENT_DIFFERENCE',
    registerName: 'Caja 1',
    branchName: 'Centro',
    cashierName: 'Ana',
    difference: 2000,
    amount: 92000,
    supplierName: 'Arcor',
  };

  it('es: names the supplier, the register, the branch, the cashier, the signed difference and the amount paid', () => {
    const text = formatCashRegisterAlertMessage(payload, translator('es')) as string;

    expect(text).toContain('Arcor');
    expect(text).toContain('Caja 1');
    expect(text).toContain('Centro');
    expect(text).toContain('Ana');
    expect(text).toContain(`+${formatCurrency(2000)}`);
    expect(text).toContain(formatCurrency(92000));
    expect(text).not.toContain('{');
  });

  it('en: the same data in English', () => {
    const text = formatCashRegisterAlertMessage(payload, translator('en')) as string;

    expect(text).toContain('Arcor');
    expect(text).toContain('Caja 1');
    expect(text).toContain(`+${formatCurrency(2000)}`);
    expect(text).not.toContain('{');
  });

  it('a negative difference carries its sign', () => {
    const text = formatCashRegisterAlertMessage({ ...payload, difference: -1500.5, amount: 88499.5 }, translator('es')) as string;
    expect(text).toContain(formatCurrency(-1500.5));
    expect(text).not.toContain(`+${formatCurrency(1500.5)}`);
  });

  it('a payload without supplier (an old or partial alert) still renders, with "?"', () => {
    const { supplierName, ...withoutSupplier } = payload;
    void supplierName;

    const text = formatCashRegisterAlertMessage(withoutSupplier, translator('es')) as string;

    expect(text).toContain('?');
    expect(text).not.toContain('{');
  });

  it('the other kinds are not affected by the new parameter', () => {
    const text = formatCashRegisterAlertMessage({ kind: 'STALE_SHIFT', registerName: 'Caja 1', branchName: 'Centro', cashierName: 'Ana', supplierName: 'Arcor' }, translator('es'));
    expect(text).toContain('lleva abierto más de 24 horas');
  });
});
