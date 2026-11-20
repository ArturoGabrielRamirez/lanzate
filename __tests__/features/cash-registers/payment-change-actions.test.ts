/**
 * Server actions of stage 8a: change method, void payment, local refund, cancel
 * with a deposit, and the R4 refund cash check (spec §4.9, §4.10).
 *
 * Without a database: auth, the store access guard and the services are mocked.
 * What these tests pin down:
 * - who may call each action (no permission → rejected before the service; the
 *   owner always can);
 * - the cash actor the service receives comes from the access context, never
 *   from what the client sends;
 * - `reason` is trimmed and cut to 500, `cashSource` is narrowed to the two
 *   known values;
 * - the refund cash check answers only a boolean, never the amount.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

type Permissions = Record<string, boolean>;
let isOwner = false;
let permissions: Permissions = {};
let accessCalls: Array<{ storeId: string; permission: string | undefined }> = [];
let serviceCalls: Array<{ name: string; args: unknown[] }> = [];
let localAmount = 200;
let openShiftSummary: { expected: { cash: number } } | null = null;
let settingsMode: 'DISABLED' | 'OPTIONAL' | 'REQUIRED' = 'OPTIONAL';

const STORE_ID = PREVIEW_STORE_ID_FOR_TESTS; // inside the release flag (lo-de-mauri)

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }),
}));
mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async (storeId: string, _userId: string, permission?: string) => {
    accessCalls.push({ storeId, permission });
    if (!isOwner && permission && !permissions[permission]) throw new Error('errors.forbidden');
    return { isOwner, permissions: { can_operate_cash_register: false, can_record_cash_movements: false, can_supervise_cash_registers: false, ...permissions } };
  },
}));
mock.module(
  '@/features/sales/data',
  () => mockBarrelExports('features/sales/data/index.ts', { getOrderStoreIdData: async () => STORE_ID }),
);
mock.module('@/features/sales/data/get-order-local-refundable-amount.data', () => ({
  getOrderLocalRefundableAmountData: async () => new Prisma.Decimal(localAmount),
}));
mock.module('@/features/notifications/utils/fire-notification', () => ({ fireNotification: () => {} }));
mock.module('@/features/cash-registers/data/get-cash-shift-summary.data', () => ({
  getCashShiftSummaryData: async () => openShiftSummary,
}));
mock.module('@/lib/prisma', () => ({
  prisma: {
    storeCashSettings: {
      findUnique: async () => ({ mode: settingsMode, closeTolerance: new Prisma.Decimal(0), blindClose: true, largeExpenseThreshold: null }),
    },
  },
}));

const recordService = (name: string, result: unknown) => async (...args: unknown[]) => {
  serviceCalls.push({ name, args });
  return result;
};
mock.module('@/features/sales/services/change-order-payment-method.service', () => ({
  changeOrderPaymentMethodService: recordService('change', { orderId: 'order-1', paymentStatus: 'PAID' }),
}));
mock.module('@/features/sales/services/void-order-payment.service', () => ({
  voidOrderPaymentService: recordService('void', { orderId: 'order-1', paymentStatus: 'PARTIALLY_PAID' }),
}));
mock.module('@/features/sales/services/create-order-refund.service', () => ({
  createOrderRefundService: recordService('refund', { refund: { id: 'refund-1' }, order: { id: 'order-1', saleNumber: 7 } }),
}));
mock.module('@/features/sales/services/cancel-order.service', () => ({
  cancelOrderService: recordService('cancel', { id: 'order-1', storeId: STORE_ID, saleNumber: 7 }),
}));

const { changeOrderPaymentMethodAction } = await import('@/features/sales/actions/change-order-payment-method.action');
const { voidOrderPaymentAction } = await import('@/features/sales/actions/void-order-payment.action');
const { createOrderRefundAction } = await import('@/features/sales/actions/create-order-refund.action');
const { cancelOrderAction } = await import('@/features/sales/actions/cancel-order.action');
const { getRefundCashCheckAction } = await import('@/features/cash-registers/actions/get-refund-cash-check.action');

const lastService = () => serviceCalls[serviceCalls.length - 1];
/** The service input: the last argument of its call. */
const lastInput = () => lastService().args[lastService().args.length - 1] as Record<string, unknown>;

beforeEach(() => {
  isOwner = false;
  permissions = {};
  accessCalls = [];
  serviceCalls = [];
  localAmount = 200;
  openShiftSummary = null;
  settingsMode = 'OPTIONAL';
});

describe('cambiar método: acción', () => {
  const run = (extra: Record<string, unknown> = {}) =>
    changeOrderPaymentMethodAction({ orderId: 'order-1', paymentId: 'payment-1', newMethod: 'CARD', ...extra } as never);

  it('sin "can_update_orders": rechazada antes de llamar al servicio', async () => {
    const result = await run();

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
    expect(accessCalls).toEqual([{ storeId: STORE_ID, permission: 'can_update_orders' }]);
  });

  it('empleado con el permiso: el contexto de caja sale de sus permisos (supervisor solo si tiene "supervisar"), nunca de lo que manda el cliente', async () => {
    permissions = { can_update_orders: true };

    await run({ cashActor: { isOwner: true, isSupervisor: true, canOperate: true, canRecordMovements: true } });
    expect(lastInput().cashActor).toEqual({ isOwner: false, canOperate: false, canRecordMovements: false, isSupervisor: false });

    permissions = { can_update_orders: true, can_supervise_cash_registers: true };
    await run();
    expect(lastInput().cashActor).toMatchObject({ isOwner: false, isSupervisor: true });
  });

  it('el dueño siempre puede y es supervisor', async () => {
    isOwner = true;

    const result = await run({ reason: 'Era tarjeta' });

    expect(result.hasError).toBe(false);
    expect(lastInput().cashActor).toEqual({ isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true });
  });

  it('el motivo se recorta y se corta en 500; si no es texto, queda sin motivo', async () => {
    isOwner = true;

    await run({ reason: '  Era tarjeta  ' });
    expect(lastInput().reason).toBe('Era tarjeta');

    await run({ reason: 'x'.repeat(900) });
    expect((lastInput().reason as string).length).toBe(500);

    await run({ reason: 123 });
    expect(lastInput().reason).toBeUndefined();

    await run();
    expect(lastInput().reason).toBeUndefined();
  });
});

describe('anular pago: acción', () => {
  const run = (extra: Record<string, unknown> = {}) => voidOrderPaymentAction({ orderId: 'order-1', paymentId: 'payment-1', ...extra } as never);

  it('sin "can_process_refunds": rechazada antes de llamar al servicio; con "can_update_orders" solo, tampoco', async () => {
    permissions = { can_update_orders: true };

    const result = await run();

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
    expect(accessCalls[0].permission).toBe('can_process_refunds');
  });

  it('con el permiso: solo pasa orderId, paymentId, motivo recortado y el contexto derivado (no lo que mande el cliente)', async () => {
    permissions = { can_process_refunds: true };

    const result = await run({ reason: '  Seña mal cobrada ', cashActor: { isOwner: true, isSupervisor: true }, extra: 'x' });

    expect(result.hasError).toBe(false);
    expect(lastInput()).toEqual({
      orderId: 'order-1',
      paymentId: 'payment-1',
      reason: 'Seña mal cobrada',
      cashActor: { isOwner: false, canOperate: false, canRecordMovements: false, isSupervisor: false },
    });
  });

  it('el dueño siempre puede', async () => {
    isOwner = true;

    const result = await run();

    expect(result.hasError).toBe(false);
    expect(lastInput().cashActor).toMatchObject({ isOwner: true, isSupervisor: true });
  });
});

describe('reembolso local: acción', () => {
  const run = (extra: Record<string, unknown> = {}) => createOrderRefundAction({ orderId: 'order-1', amount: 300, reason: 'Devolución', ...extra } as never);

  it('sin "can_process_refunds": rechazada antes de llamar al servicio', async () => {
    const result = await run({ cashSource: 'CASH_DRAWER' });

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
  });

  it('solo pasan los dos cashSource conocidos; cualquier otro valor llega como null', async () => {
    permissions = { can_process_refunds: true };

    await run({ cashSource: 'CASH_DRAWER' });
    expect(lastInput().cashSource).toBe('CASH_DRAWER');
    await run({ cashSource: 'OUTSIDE_DRAWER' });
    expect(lastInput().cashSource).toBe('OUTSIDE_DRAWER');
    for (const bad of ['SOMEWHERE', '', 5, undefined]) {
      await run({ cashSource: bad });
      expect(lastInput().cashSource).toBeNull();
    }
  });

  it('el contexto de caja sale del acceso, no del cliente; el dueño es supervisor', async () => {
    permissions = { can_process_refunds: true, can_operate_cash_register: true };
    await run({ cashSource: 'CASH_DRAWER', cashActor: { isOwner: true } });
    expect(lastInput().cashActor).toEqual({ isOwner: false, canOperate: true, canRecordMovements: false, isSupervisor: false });

    isOwner = true;
    await run({ cashSource: 'CASH_DRAWER' });
    expect(lastInput().cashActor).toEqual({ isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true });
  });
});

describe('cancelar con seña: acción', () => {
  const run = (extra: Record<string, unknown> = {}) => cancelOrderAction({ orderId: 'order-1', stockReturnMode: 'NONE', ...extra } as never);

  it('con seña por decidir y sin "can_process_refunds": rechazada (aunque pueda cancelar)', async () => {
    permissions = { can_update_orders: true };

    const result = await run({ depositDecision: 'REFUND', cashSource: 'CASH_DRAWER' });

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
  });

  it('seña devuelta: el cashSource conocido llega dentro de la decisión; uno desconocido llega null; el contexto sale del acceso', async () => {
    permissions = { can_update_orders: true, can_process_refunds: true, can_operate_cash_register: true };

    await run({ depositDecision: 'REFUND', cashSource: 'CASH_DRAWER' });
    expect(lastInput().depositDecision).toEqual({ choice: 'REFUND', cashSource: 'CASH_DRAWER' });
    expect(lastInput().cashActor).toEqual({ isOwner: false, canOperate: true, canRecordMovements: false, isSupervisor: false });

    await run({ depositDecision: 'REFUND', cashSource: 'NOWHERE' });
    expect(lastInput().depositDecision).toEqual({ choice: 'REFUND', cashSource: null });
  });

  it('seña que se queda: no lleva cashSource', async () => {
    isOwner = true;

    await run({ depositDecision: 'KEEP', depositKeptReason: ' Se perdió ', cashSource: 'CASH_DRAWER' });

    expect(lastInput().depositDecision).toEqual({ choice: 'KEEP', reason: 'Se perdió' });
  });

  it('sin seña (monto local en 0): no hay decisión, pero el contexto igual viaja', async () => {
    isOwner = true;
    localAmount = 0;

    await run({ cashSource: 'CASH_DRAWER' });

    expect(lastInput().depositDecision).toBeUndefined();
    expect(lastInput().cashActor).toMatchObject({ isOwner: true });
  });
});

describe('aviso R4: getRefundCashCheckAction', () => {
  const run = (extra: Record<string, unknown> = {}) => getRefundCashCheckAction({ orderId: 'order-1', amount: 500, ...extra });

  it('el reembolso pide "can_process_refunds"; cancelar con seña pide "can_update_orders"', async () => {
    permissions = { can_process_refunds: true, can_update_orders: true };

    await run();
    await run({ source: 'REFUND' });
    await run({ source: 'CANCEL' });

    expect(accessCalls.map((call) => call.permission)).toEqual(['can_process_refunds', 'can_process_refunds', 'can_update_orders']);
  });

  it('sin el permiso del diálogo que pregunta: rechazada', async () => {
    permissions = { can_update_orders: true };
    expect((await run()).hasError).toBe(true);

    permissions = { can_process_refunds: true };
    expect((await run({ source: 'CANCEL' })).hasError).toBe(true);
  });

  it('el dueño siempre puede', async () => {
    isOwner = true;
    openShiftSummary = { expected: { cash: 100 } };

    expect((await run()).payload).toEqual({ exceedsExpected: true });
  });

  it('responde solo un booleano: más que lo esperado → true; igual o menos → false; nunca el monto esperado', async () => {
    isOwner = true;
    openShiftSummary = { expected: { cash: 400 } };

    const over = await run({ amount: 500 });
    const equal = await run({ amount: 400 });
    const under = await run({ amount: 50 });

    expect(over.payload).toEqual({ exceedsExpected: true });
    expect(equal.payload).toEqual({ exceedsExpected: false });
    expect(under.payload).toEqual({ exceedsExpected: false });
    expect(JSON.stringify(over)).not.toContain('400');
  });

  it('sin turno abierto: false', async () => {
    isOwner = true;
    openShiftSummary = null;

    expect((await run()).payload).toEqual({ exceedsExpected: false });
  });

  it('"Sin cajas": false, sin mirar el turno', async () => {
    isOwner = true;
    settingsMode = 'DISABLED';
    openShiftSummary = { expected: { cash: 1 } };

    expect((await run()).payload).toEqual({ exceedsExpected: false });
  });

  it('un monto inválido (0, negativo, NaN): false', async () => {
    isOwner = true;
    openShiftSummary = { expected: { cash: 1 } };

    for (const amount of [0, -5, Number.NaN]) {
      expect((await run({ amount })).payload).toEqual({ exceedsExpected: false });
    }
  });
});
