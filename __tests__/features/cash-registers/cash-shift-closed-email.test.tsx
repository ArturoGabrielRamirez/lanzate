/**
 * Closing receipt by mail (cash registers stage 15, requirements S12, spec §4.13)
 *
 * Without a database:
 * - `buildCashShiftClosedEmailProps`: the S12 content (shift, collections per
 *   method, movements by category, cash count, pending supplier payments), the
 *   difference notice only past the tolerance, a shift closed without a count;
 * - `CashShiftClosedEmail`: renders those sections, the notice and the link;
 * - `listCashAlertEmailRecipientsData`: owner + active supervisors, not
 *   anonymized, one entry per person (Prisma mocked, the `where`s are checked);
 * - `sendCashShiftClosedEmailService`: one mail per recipient with the same
 *   subject, nothing for an open shift / no recipients, and one mail failing
 *   does not stop the others nor reject.
 */

import { render } from '@react-email/render';
import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

import type { CashAlertContext, CashShiftReceipt } from '@/features/cash-registers/types/cash-registers.types';
import { buildCashShiftClosedEmailProps } from '@/features/cash-registers/utils/build-cash-shift-closed-email-props';
import { CashShiftClosedEmail } from '@/features/global/components/email-templates/CashShiftClosedEmail';
import { formatCurrency } from '@/features/global/utils/format-currency';

import type { ReactElement } from 'react';

// --- data and services mocked for the recipients and the service ---

const prismaStore = { findUnique: mock(async (args: unknown): Promise<{ ownerId: string } | null> => { void args; return { ownerId: 'owner-1' }; }) };
const prismaEmployee = { findMany: mock(async (args: unknown): Promise<{ userId: string }[]> => { void args; return []; }) };
const prismaUser = { findMany: mock(async (args: unknown): Promise<{ id: string; email: string; displayName: string | null; username: string }[]> => { void args; return []; }) };
mock.module('@/lib/prisma', () => ({ prisma: { store: prismaStore, storeEmployee: prismaEmployee, user: prismaUser } }));

const sendEmail = mock(async (input: Record<string, unknown>) => {
  void input;
  return { id: 'email-1' };
});
mock.module('@/features/global/services/email.service', () => ({ sendEmail }));

const { listCashAlertEmailRecipientsData } = await import('@/features/cash-registers/data/list-cash-alert-email-recipients.data');

let receiptFromData: CashShiftReceipt | null = null;
const getCashShiftReceiptData = mock(async (shiftId: string, storeId: string) => {
  void shiftId;
  void storeId;
  return receiptFromData;
});
mock.module('@/features/cash-registers/data/get-cash-shift-receipt.data', () => ({ getCashShiftReceiptData }));

type Recipient = { userId: string; email: string; name: string };
let recipientsFromData: Recipient[] = [];
const listRecipients = mock(async (storeId: string) => {
  void storeId;
  return recipientsFromData;
});
mock.module('@/features/cash-registers/data/list-cash-alert-email-recipients.data', () => ({ listCashAlertEmailRecipientsData: listRecipients }));

const getCashAlertContextData = mock(async (storeId: string, target: Record<string, string>) => {
  void storeId;
  void target;
  return CONTEXT;
});
mock.module('@/features/cash-registers/data/get-cash-alert-context.data', () => ({ getCashAlertContextData }));

const { sendCashShiftClosedEmailService } = await import('@/features/cash-registers/services/send-cash-shift-closed-email.service');

// --- fixtures ---

const CONTEXT: CashAlertContext = {
  storeName: 'Mi Tienda',
  subdomain: 'mi-tienda',
  settings: { mode: 'OPTIONAL', closeTolerance: 10, blindClose: true, largeExpenseThreshold: null },
  registerId: 'register-1',
  registerName: 'Caja 1',
  branchName: 'Centro',
  cashierUserId: 'user-cashier',
  cashierName: 'Ana',
  previousCashierUserId: null,
  previousCashierIsSupervisor: false,
};

function receipt(overrides: Partial<CashShiftReceipt> = {}): CashShiftReceipt {
  return {
    shiftId: 'shift-1',
    openedByUserId: 'user-cashier',
    closedByUserId: 'user-cashier',
    registerName: 'Caja 1',
    branchName: 'Centro',
    cashierName: 'Ana',
    closedByName: 'Ana',
    openedAt: new Date('2026-11-13T12:00:00Z'),
    closedAt: new Date('2026-11-13T21:30:00Z'),
    closeKind: 'COUNTED',
    openingCountedCash: 1000,
    methods: [
      { method: 'CASH', customKey: null, methodLabel: null, mpVerified: false, collected: 8000, refunded: 500, expected: 7500, declared: null },
      { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true, collected: 3000, refunded: 0, expected: 3000, declared: null },
      { method: 'CARD', customKey: 'visa', methodLabel: 'Visa débito', mpVerified: false, collected: 2000, refunded: 0, expected: 2000, declared: null },
    ],
    cashRefunded: 500,
    movements: [
      { type: 'EXPENSE', category: 'STORE_EXPENSE', count: 2, total: 1200 },
      { type: 'INCOME', category: 'CHANGE_FUND', count: 1, total: 300 },
    ],
    closingExpectedCash: 8000,
    closingCountedCash: 7900,
    closingDifference: -100,
    closingDifferenceReason: 'Billete roto',
    closingWithdrawal: 5000,
    leftInRegister: 2900,
    pendingSupplierPayments: [{ id: 'sp-1', supplierName: 'Distribuidora Sur', assignedAmount: 4500 }],
    ...overrides,
  };
}

/** Rendered HTML without React's text-node separators, so a greeting reads as one string. */
async function renderText(element: ReactElement): Promise<string> {
  return (await render(element)).replace(/<!-- -->/g, '');
}

function allText(props: ReturnType<typeof buildCashShiftClosedEmailProps>): string {
  return props.sections.flatMap((section) => [section.title, ...section.rows.flatMap((row) => [row.label, row.value])]).join(' | ');
}

function section(props: ReturnType<typeof buildCashShiftClosedEmailProps>, title: string) {
  return props.sections.find((candidate) => candidate.title === title);
}

describe('buildCashShiftClosedEmailProps: the S12 content', () => {
  it('names the recipient, store, register and branch, and links to the shift detail', () => {
    const props = buildCashShiftClosedEmailProps(receipt(), CONTEXT, 'Marta');
    expect(props.recipientName).toBe('Marta');
    expect(props.storeName).toBe('Mi Tienda');
    expect(props.registerName).toBe('Caja 1');
    expect(props.branchName).toBe('Centro');
    expect(props.detailUrl).toEndWith('/stores/mi-tienda/operations/cash-registers/shifts/shift-1');
  });

  it('shift: cashier, opening and closing time, opening cash', () => {
    const rows = section(buildCashShiftClosedEmailProps(receipt(), CONTEXT, 'Marta'), 'Turno')!.rows;
    expect(rows.find((row) => row.label === 'Cajero')?.value).toBe('Ana');
    expect(rows.find((row) => row.label === 'Apertura')).toBeDefined();
    expect(rows.find((row) => row.label === 'Cierre')).toBeDefined();
    expect(rows.find((row) => row.label === 'Efectivo inicial')?.value).toBe(formatCurrency(1000));
    // closed by the cashier, counted: neither "Cerrado por" nor "Tipo de cierre"
    expect(rows.find((row) => row.label === 'Cerrado por')).toBeUndefined();
    expect(rows.find((row) => row.label === 'Tipo de cierre')).toBeUndefined();
  });

  it('shift closed by someone else: says who', () => {
    const props = buildCashShiftClosedEmailProps(receipt({ closedByUserId: 'user-boss', closedByName: 'Marta' }), CONTEXT, 'Marta');
    expect(section(props, 'Turno')!.rows.find((row) => row.label === 'Cerrado por')?.value).toBe('Marta');
  });

  it('collections per method: amount, refunded, custom label and the MP verification', () => {
    const rows = section(buildCashShiftClosedEmailProps(receipt(), CONTEXT, 'Marta'), 'Ventas y cobros por método')!.rows;
    expect(rows).toEqual([
      { label: 'Efectivo', value: `${formatCurrency(8000)} (devuelto ${formatCurrency(500)})` },
      { label: 'MercadoPago (verificado por MP)', value: formatCurrency(3000) },
      { label: 'Visa débito', value: formatCurrency(2000) },
    ]);
  });

  it('no collections: says so', () => {
    const rows = section(buildCashShiftClosedEmailProps(receipt({ methods: [], cashRefunded: 0 }), CONTEXT, 'Marta'), 'Ventas y cobros por método')!.rows;
    expect(rows).toEqual([{ label: 'Cobros', value: 'No hubo cobros en este turno.' }]);
  });

  it('cash refunds appear as their own section only when there were some', () => {
    expect(section(buildCashShiftClosedEmailProps(receipt(), CONTEXT, 'Marta'), 'Devoluciones en efectivo')!.rows[0].value).toBe(formatCurrency(500));
    expect(section(buildCashShiftClosedEmailProps(receipt({ cashRefunded: 0 }), CONTEXT, 'Marta'), 'Devoluciones en efectivo')).toBeUndefined();
  });

  it('movements by category: expenses negative, incomes positive, with their count', () => {
    const rows = section(buildCashShiftClosedEmailProps(receipt(), CONTEXT, 'Marta'), 'Movimientos')!.rows;
    expect(rows).toEqual([
      { label: 'Egreso · Gastos del local (2)', value: formatCurrency(-1200) },
      { label: 'Ingreso · Ingreso de cambio (1)', value: formatCurrency(300) },
    ]);
  });

  it('no movements: says so', () => {
    const rows = section(buildCashShiftClosedEmailProps(receipt({ movements: [] }), CONTEXT, 'Marta'), 'Movimientos')!.rows;
    expect(rows).toEqual([{ label: 'Movimientos', value: 'No hubo movimientos en este turno.' }]);
  });

  it('cash count: expected, counted, signed difference, reason, withdrawal, what was left', () => {
    const rows = section(buildCashShiftClosedEmailProps(receipt(), CONTEXT, 'Marta'), 'Efectivo')!.rows;
    expect(rows.find((row) => row.label === 'Efectivo esperado')?.value).toBe(formatCurrency(8000));
    expect(rows.find((row) => row.label === 'Efectivo contado')?.value).toBe(formatCurrency(7900));
    expect(rows.find((row) => row.label === 'Diferencia')).toMatchObject({ value: formatCurrency(-100), highlight: true });
    expect(rows.find((row) => row.label === 'Motivo de la diferencia')?.value).toBe('Billete roto');
    expect(rows.find((row) => row.label === 'Retiro')?.value).toBe(formatCurrency(5000));
    expect(rows.find((row) => row.label === 'Quedó en la caja')?.value).toBe(formatCurrency(2900));
  });

  it('a positive difference is shown with a plus sign', () => {
    const rows = section(buildCashShiftClosedEmailProps(receipt({ closingDifference: 40, closingCountedCash: 8040 }), CONTEXT, 'Marta'), 'Efectivo')!.rows;
    expect(rows.find((row) => row.label === 'Diferencia')?.value).toBe(`+${formatCurrency(40)}`);
  });

  it('a zero difference is not highlighted and has no reason row', () => {
    const rows = section(
      buildCashShiftClosedEmailProps(receipt({ closingDifference: 0, closingCountedCash: 8000, closingDifferenceReason: null }), CONTEXT, 'Marta'),
      'Efectivo',
    )!.rows;
    expect(rows.find((row) => row.label === 'Diferencia')?.highlight).toBe(false);
    expect(rows.find((row) => row.label === 'Motivo de la diferencia')).toBeUndefined();
  });

  it('pending supplier payments are listed with supplier and amount, and the section is absent when there are none', () => {
    const rows = section(buildCashShiftClosedEmailProps(receipt(), CONTEXT, 'Marta'), 'Pagos a proveedores pendientes')!.rows;
    expect(rows).toEqual([{ label: 'Distribuidora Sur', value: formatCurrency(4500) }]);
    expect(section(buildCashShiftClosedEmailProps(receipt({ pendingSupplierPayments: [] }), CONTEXT, 'Marta'), 'Pagos a proveedores pendientes')).toBeUndefined();
  });

  it('a shift closed without a count says so and explains why; no difference row', () => {
    const props = buildCashShiftClosedEmailProps(
      receipt({
        closeKind: 'AUTO_STORE_CLOSED',
        closingCountedCash: null,
        closingDifference: null,
        closingDifferenceReason: null,
        closingWithdrawal: null,
        leftInRegister: null,
      }),
      CONTEXT,
      'Marta',
    );
    const cash = section(props, 'Efectivo')!.rows;
    expect(cash.find((row) => row.label === 'Efectivo contado')?.value).toBe('Sin conteo');
    expect(cash.find((row) => row.label === 'Diferencia')).toBeUndefined();
    expect(cash.find((row) => row.label === 'Quedó en la caja')?.value).toBe('—');
    expect(section(props, 'Turno')!.rows.find((row) => row.label === 'Tipo de cierre')?.value).toContain('la tienda se cerró');
    expect(props.differenceNotice).toBeNull();
  });

  it('a person with no name reads "Sin nombre"', () => {
    const props = buildCashShiftClosedEmailProps(receipt({ cashierName: null }), CONTEXT, 'Marta');
    expect(allText(props)).toContain('Sin nombre');
  });
});

describe('buildCashShiftClosedEmailProps: the difference notice', () => {
  it('past the tolerance: the notice carries the signed difference', () => {
    const props = buildCashShiftClosedEmailProps(receipt({ closingDifference: -100 }), CONTEXT, 'Marta');
    expect(props.differenceNotice).toContain(formatCurrency(-100));
    expect(props.differenceNotice).toContain('tolerancia');
  });

  it('exactly at the tolerance or under it: no notice', () => {
    expect(buildCashShiftClosedEmailProps(receipt({ closingDifference: -10 }), CONTEXT, 'Marta').differenceNotice).toBeNull();
    expect(buildCashShiftClosedEmailProps(receipt({ closingDifference: 5 }), CONTEXT, 'Marta').differenceNotice).toBeNull();
    expect(buildCashShiftClosedEmailProps(receipt({ closingDifference: 0 }), CONTEXT, 'Marta').differenceNotice).toBeNull();
  });
});

describe('CashShiftClosedEmail template', () => {
  it('renders the greeting, the sections, the notice and the link to the shift', async () => {
    const props = buildCashShiftClosedEmailProps(receipt(), CONTEXT, 'Marta');
    const html = await renderText(CashShiftClosedEmail(props));

    expect(html).toContain('Hola, Marta');
    expect(html).toContain('Mi Tienda');
    expect(html).toContain('Caja 1');
    expect(html).toContain('Ventas y cobros por método');
    expect(html).toContain('Visa débito');
    expect(html).toContain('Distribuidora Sur');
    expect(html).toContain('Billete roto');
    expect(html).toContain('tolerancia');
    expect(html).toContain(props.detailUrl);
    expect(html).toContain('Ver el turno');
  });

  it('without a notice, it does not mention the tolerance', async () => {
    const props = buildCashShiftClosedEmailProps(receipt({ closingDifference: 0, closingCountedCash: 8000 }), CONTEXT, 'Marta');
    const html = await renderText(CashShiftClosedEmail(props));
    expect(html).not.toContain('tolerancia');
  });
});

describe('listCashAlertEmailRecipientsData: owner and active supervisors with a mailbox', () => {
  beforeEach(() => {
    prismaStore.findUnique.mockClear();
    prismaEmployee.findMany.mockClear();
    prismaUser.findMany.mockClear();
    prismaStore.findUnique.mockImplementation(async () => ({ ownerId: 'owner-1' }));
    prismaEmployee.findMany.mockImplementation(async () => []);
    prismaUser.findMany.mockImplementation(async () => []);
  });

  it('asks for active employees of the store with the supervise permission, in that store only', async () => {
    await listCashAlertEmailRecipientsData('store-1');
    const where = (prismaEmployee.findMany.mock.calls[0][0] as { where: Record<string, unknown> }).where;
    expect(where).toEqual({ storeId: 'store-1', is_active: true, can_supervise_cash_registers: true });
  });

  it('asks for users not anonymized, among the owner and the supervisors, without repeating anyone', async () => {
    prismaEmployee.findMany.mockImplementation(async () => [{ userId: 'sup-1' }, { userId: 'owner-1' }, { userId: 'sup-1' }]);
    prismaUser.findMany.mockImplementation(async () => [
      { id: 'owner-1', email: 'owner@test.com', displayName: 'Dueña', username: 'duena' },
      { id: 'sup-1', email: 'sup@test.com', displayName: null, username: 'supervisor' },
    ]);

    const recipients = await listCashAlertEmailRecipientsData('store-1');

    const where = (prismaUser.findMany.mock.calls[0][0] as { where: { id: { in: string[] }; isAnonymized: boolean } }).where;
    expect(where.isAnonymized).toBe(false);
    expect([...where.id.in].sort()).toEqual(['owner-1', 'sup-1']);
    expect(recipients).toEqual([
      { userId: 'owner-1', email: 'owner@test.com', name: 'Dueña' },
      { userId: 'sup-1', email: 'sup@test.com', name: 'supervisor' },
    ]);
  });

  it('a store that does not exist has no recipients and reads no users', async () => {
    prismaStore.findUnique.mockImplementation(async () => null);
    expect(await listCashAlertEmailRecipientsData('ghost')).toEqual([]);
    expect(prismaUser.findMany).not.toHaveBeenCalled();
  });
});

describe('sendCashShiftClosedEmailService', () => {
  beforeEach(() => {
    receiptFromData = receipt();
    recipientsFromData = [
      { userId: 'owner-1', email: 'owner@test.com', name: 'Dueña' },
      { userId: 'sup-1', email: 'sup@test.com', name: 'Sup' },
    ];
    sendEmail.mockClear();
    getCashShiftReceiptData.mockClear();
    listRecipients.mockClear();
    getCashAlertContextData.mockClear();
  });

  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('sends one mail to each recipient with the same subject and their own greeting', async () => {
    await sendCashShiftClosedEmailService('store-1', 'shift-1', CONTEXT);

    expect(sendEmail).toHaveBeenCalledTimes(2);
    const calls = sendEmail.mock.calls.map((call) => call[0]);
    expect(calls.map((input) => input.to)).toEqual(['owner@test.com', 'sup@test.com']);
    expect(calls.every((input) => input.subject === 'Cierre de Caja 1 (Centro) en Mi Tienda')).toBe(true);

    const html = await renderText((calls[1] as { react: ReactElement }).react);
    expect(html).toContain('Hola, Sup');
  });

  it('reads the receipt and the recipients scoped to the store', async () => {
    await sendCashShiftClosedEmailService('store-1', 'shift-1', CONTEXT);
    expect(getCashShiftReceiptData).toHaveBeenCalledWith('shift-1', 'store-1');
    expect(listRecipients).toHaveBeenCalledWith('store-1');
  });

  it('reads the context itself when the caller does not pass it', async () => {
    await sendCashShiftClosedEmailService('store-1', 'shift-1');
    expect(getCashAlertContextData).toHaveBeenCalledWith('store-1', { shiftId: 'shift-1' });
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it('passes the context along without reading it again', async () => {
    await sendCashShiftClosedEmailService('store-1', 'shift-1', CONTEXT);
    expect(getCashAlertContextData).not.toHaveBeenCalled();
  });

  it('sends nothing for a shift that is not closed or does not exist', async () => {
    receiptFromData = receipt({ closedAt: null });
    await sendCashShiftClosedEmailService('store-1', 'shift-1', CONTEXT);
    receiptFromData = null;
    await sendCashShiftClosedEmailService('store-1', 'shift-1', CONTEXT);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('sends nothing when nobody can be mailed', async () => {
    recipientsFromData = [];
    await sendCashShiftClosedEmailService('store-1', 'shift-1', CONTEXT);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('one mail failing is logged, does not stop the others and does not reject', async () => {
    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    sendEmail.mockImplementationOnce(async () => {
      throw new Error('resend 500');
    });

    await sendCashShiftClosedEmailService('store-1', 'shift-1', CONTEXT);
    await flush();

    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
