/**
 * Text of every `CASH_REGISTER_ALERT` kind (cash registers stage 15, spec §4.13)
 *
 * Without a database. The messages are the real `es.json` / `en.json`, read
 * through a real next-intl translator (nothing about next-intl is mocked):
 * - each kind of `CASH_ALERT_KINDS` has a text in both languages, and that text
 *   uses the payload's register, branch and cashier;
 * - the es and en keys of `CASH_REGISTER_ALERT` are the same;
 * - an unknown `kind` (an alert from a newer deploy) falls back to the
 *   notification type name, and so does a missing kind;
 * - the `select` variants (adjustment kind, close kind, previous count) pick
 *   the right branch and fall back to `other`.
 */

import { describe, expect, it } from 'bun:test';
import { createTranslator } from 'next-intl';

import { CASH_ALERT_KINDS } from '@/features/cash-registers/constants/cash-registers.constants';
import type { CashAlertKind } from '@/features/cash-registers/types/cash-registers.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { NotificationTypesTranslator } from '@/features/notifications/types/notification.types';
import { formatCashRegisterAlertMessage } from '@/features/notifications/utils/format-cash-register-alert-message';
import { formatNotificationMessage } from '@/features/notifications/utils/format-notification-message';
import en from '@/messages/en.json';
import es from '@/messages/es.json';


function translator(locale: 'es' | 'en'): NotificationTypesTranslator {
  return createTranslator({
    locale,
    messages: locale === 'es' ? es : en,
    namespace: 'global.accountNotifications.types',
  }) as unknown as NotificationTypesTranslator;
}

const tEs = translator('es');
const tEn = translator('en');

const BASE = { registerName: 'Caja 1', branchName: 'Centro', cashierName: 'Ana' };

describe('CASH_REGISTER_ALERT messages: every kind has a text in es and en', () => {
  for (const kind of CASH_ALERT_KINDS) {
    it(`${kind}: es and en render with register and branch`, () => {
      const payload = { kind, ...BASE, difference: -150, amount: 5000, adjustmentKind: 'PAYMENT_VOIDED', closeKind: 'AUTO_STORE_CLOSED' };

      for (const t of [tEs, tEn]) {
        const text = formatCashRegisterAlertMessage(payload, t);
        expect(text).not.toBeNull();
        expect(text).not.toContain('CASH_REGISTER_ALERT');
        expect(text).not.toContain('{');
        expect(text).toContain('Caja 1');
        expect(text).toContain('Centro');
      }
    });
  }

  it('the kinds that talk about the cashier name them', () => {
    const named: CashAlertKind[] = [
      'CLOSE_DIFFERENCE',
      'OPENING_DIFFERENCE',
      'LATE_ADJUSTMENT',
      'STALE_SHIFT',
      'SHIFT_AUTO_CLOSED',
      'COUNT_CORRECTED',
      'MOVEMENTS_AFTER_REVEAL',
    ];
    for (const kind of named) {
      expect(formatCashRegisterAlertMessage({ kind, ...BASE }, tEs)).toContain('Ana');
      expect(formatCashRegisterAlertMessage({ kind, ...BASE }, tEn)).toContain('Ana');
    }
  });

  it('a missing cashier name reads "un cajero sin nombre" (es)', () => {
    const text = formatCashRegisterAlertMessage({ kind: 'STALE_SHIFT', registerName: 'Caja 1', branchName: 'Centro', cashierName: null }, tEs);
    expect(text).toContain('un cajero sin nombre');
  });

  it('a missing register or branch reads "?"', () => {
    const text = formatCashRegisterAlertMessage({ kind: 'LARGE_EXPENSE', amount: 100 }, tEs);
    expect(text).toContain('?');
  });
});

describe('CASH_REGISTER_ALERT messages: the amounts', () => {
  it('CLOSE_DIFFERENCE shows the signed difference', () => {
    expect(formatCashRegisterAlertMessage({ kind: 'CLOSE_DIFFERENCE', ...BASE, difference: 250 }, tEs)).toContain(`+${formatCurrency(250)}`);
    expect(formatCashRegisterAlertMessage({ kind: 'CLOSE_DIFFERENCE', ...BASE, difference: -250 }, tEs)).toContain(formatCurrency(-250));
  });

  it('LARGE_EXPENSE shows the amount', () => {
    expect(formatCashRegisterAlertMessage({ kind: 'LARGE_EXPENSE', ...BASE, amount: 12000 }, tEs)).toContain(formatCurrency(12000));
  });

  it('COUNT_CORRECTED shows the previous and the corrected count, or "sin conteo previo"', () => {
    const withPrevious = formatCashRegisterAlertMessage(
      { kind: 'COUNT_CORRECTED', ...BASE, previousCountedCash: 1000, correctedCountedCash: 1200 },
      tEs,
    );
    expect(withPrevious).toContain(formatCurrency(1000));
    expect(withPrevious).toContain(formatCurrency(1200));

    const withoutPrevious = formatCashRegisterAlertMessage(
      { kind: 'COUNT_CORRECTED', ...BASE, previousCountedCash: null, correctedCountedCash: 1200 },
      tEs,
    );
    expect(withoutPrevious).toContain('sin conteo previo');
    expect(withoutPrevious).toContain(formatCurrency(1200));
  });
});

describe('CASH_REGISTER_ALERT messages: the select variants', () => {
  it('LATE_ADJUSTMENT names each adjustment kind and falls back to a generic text', () => {
    const text = (adjustmentKind?: string) => formatCashRegisterAlertMessage({ kind: 'LATE_ADJUSTMENT', ...BASE, adjustmentKind }, tEs);
    expect(text('PAYMENT_METHOD_CHANGED')).toContain('Se cambió el método de un pago');
    expect(text('PAYMENT_VOIDED')).toContain('Se anuló un pago');
    expect(text('LATE_OFFLINE_SALE')).toContain('Llegó una venta sin conexión');
    expect(text('MP_REVERSAL')).toContain('Mercado Pago');
    expect(text('MOVEMENT_VOIDED')).toContain('Se anuló un movimiento');
    expect(text('SOMETHING_NEW')).toContain('Se ajustó el turno');
    expect(text(undefined)).toContain('Se ajustó el turno');
  });

  it('SHIFT_AUTO_CLOSED gives the reason of each close kind and falls back to a generic text', () => {
    const text = (closeKind?: string) => formatCashRegisterAlertMessage({ kind: 'SHIFT_AUTO_CLOSED', ...BASE, closeKind }, tEs);
    expect(text('AUTO_EMPLOYEE_DEACTIVATED')).toContain('dejó de ser empleado');
    expect(text('AUTO_PERMISSION_REMOVED')).toContain('permiso de operar caja');
    expect(text('AUTO_STORE_CLOSED')).toContain('la tienda se cerró');
    expect(text('OTHER_THING')).toBe('Se cerró sin conteo el turno de Ana en Caja 1 (Centro).');
  });
});

describe('CASH_REGISTER_ALERT messages: es and en have the same keys', () => {
  const esMessages = es.global.accountNotifications.types.CASH_REGISTER_ALERT as Record<string, string>;
  const enMessages = en.global.accountNotifications.types.CASH_REGISTER_ALERT as Record<string, string>;
  const esKeys = Object.keys(esMessages).sort();
  const enKeys = Object.keys(enMessages).sort();

  it('same keys in both languages', () => {
    expect(enKeys).toEqual(esKeys);
  });

  it('there is a key for each kind, plus unknownCashier', () => {
    expect(esKeys).toEqual([...CASH_ALERT_KINDS, 'unknownCashier'].sort());
  });

  it('every message uses the same placeholders in es and en', () => {
    const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\w+)(?:,|\})/g)].map((match) => match[1]))].sort();
    for (const key of esKeys) {
      expect({ key, placeholders: placeholders(enMessages[key]) }).toEqual({ key, placeholders: placeholders(esMessages[key]) });
    }
  });
});

describe('formatNotificationMessage: CASH_REGISTER_ALERT', () => {
  it('routes to the kind text', () => {
    const text = formatNotificationMessage('CASH_REGISTER_ALERT', { kind: 'STALE_SHIFT', ...BASE }, tEs);
    expect(text).toContain('lleva abierto más de 24 horas');
  });

  it('an unknown kind falls back to the type name', () => {
    expect(formatNotificationMessage('CASH_REGISTER_ALERT', { kind: 'BRAND_NEW_KIND', ...BASE }, tEs)).toBe('CASH_REGISTER_ALERT');
  });

  it('a payload without kind falls back to the type name', () => {
    expect(formatNotificationMessage('CASH_REGISTER_ALERT', {}, tEn)).toBe('CASH_REGISTER_ALERT');
  });
});
