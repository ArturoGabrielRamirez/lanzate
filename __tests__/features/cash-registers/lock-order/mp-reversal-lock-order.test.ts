/**
 * Ajuste MP_REVERSAL de un reembolso o contracargo de Mercado Pago — orden de
 * bloqueos (spec §4.0, §4.11, §9.1; etapa 8b)
 *
 * - Helper (`recordMpReversalAdjustmentData`): lee el reembolso y su pago →
 *   (con turno) turno SHARE → (turno cerrado) `INSERT … ON CONFLICT DO NOTHING`.
 *   Turno abierto: el SHARE y nada más. Pago sin turno: ninguna consulta de
 *   cajas. Reembolso que no está SUCCEEDED: ni siquiera se mira el pago.
 * - Webhook (`recordMpRefundsData`), pasos 1 y 2: el helper corre después de que
 *   la fila queda SUCCEEDED, una vez por fila; `reversalShiftIds` junta solo los
 *   turnos donde ESE llamado escribió.
 * - Reembolso desde Lanzate (`processMpRefundService`), paso 3 en sus tres ramas
 *   (cierra la reserva, adopta la fila del webhook, la reserva ya estaba
 *   SUCCEEDED) y "ya reembolsado": orden FOR UPDATE → … → turno SHARE → insert, el
 *   aviso solo después del commit y solo si ese llamado escribió.
 * - Ninguna consulta usa FOR UPDATE sobre cash_shifts, cash_registers,
 *   cash_movements ni store_employees.
 *
 * Sin base: `@/lib/prisma` está mockeado con una transacción falsa que anota
 * cada consulta cruda y cada llamada de Prisma; los pasos de datos pesados de
 * `processMpRefundService` son espías que anotan en la misma lista. El helper es
 * el real en todos los casos.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

const SHIFT_ID = 'shift-1';
const ORDER_ID = 'order-1';
const STORE_ID = 'store-1';
const PAYMENT_ID = 'payment-1';

/** Every call, in order: `model.method`, `$queryRaw: <sql>`, `$executeRaw: <sql>` or `step: <name>`. */
let calls: string[] = [];
let notified: Array<Record<string, unknown>> = [];
/** The argument of the last `$executeRaw`, to read the values the INSERT got. */
let lastInsert: { sql: string; values: unknown[] } | null = null;

// What the fake transaction answers
let refundRow: { status: string; amount: Prisma.Decimal; payment: { cashShiftId: string | null; method: string; customKey: string | null } | null } | null = null;
let shiftRow: { status: 'OPEN' | 'CLOSED' | 'CONFLICT' } | null = null;
/** Rows the raw INSERT reports it wrote (0: ON CONFLICT DO NOTHING hit an existing adjustment). */
let insertedRows = 1;
let updateManyCount = 1;
/** The MP refund row `current` of processMpRefundService step 3, and the row the webhook may already have recorded under the same MP id. */
let currentRefund: { id: string; orderPaymentId: string; status: string; amount: Prisma.Decimal; metadata: unknown };
let webhookRefund: { id: string; orderPaymentId: string; amount: Prisma.Decimal } | null = null;
let pendingReservation: { id: string; orderPaymentId: string; amount: Prisma.Decimal; idempotencyKey: string; createdAt: Date; metadata: unknown };
let mpAnswer: { id: number; amount: number } | { error: unknown } = { id: 555, amount: 300 };
let mpConnected = true;

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

const fakeTx = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$queryRaw') {
        return async (arg: unknown) => {
          calls.push(`$queryRaw: ${sqlText(arg)}`);
          return shiftRow ? [{ id: SHIFT_ID, store_id: STORE_ID, branch_id: 'branch-1', register_id: 'reg-1', opened_by_user_id: 'user-1', ...shiftRow }] : [];
        };
      }
      if (model === '$executeRaw') {
        return async (arg: unknown) => {
          const text = sqlText(arg);
          calls.push(`$executeRaw: ${text}`);
          if (text.includes('INSERT INTO cash_shift_adjustments')) {
            lastInsert = { sql: text, values: (arg as { values: unknown[] }).values };
            return insertedRows;
          }
          return 1;
        };
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async (args?: { where?: { id?: string } }) => {
              calls.push(`${model}.${method}`);
              if (model === 'orderRefund' && method === 'findUnique') return refundRow ? { id: args?.where?.id ?? 'refund-1', orderId: ORDER_ID, orderPaymentId: PAYMENT_ID, ...refundRow, payment: refundRow.payment ? { id: PAYMENT_ID, ...refundRow.payment } : null } : null;
              if (model === 'orderRefund' && method === 'findUniqueOrThrow') return currentRefund;
              if (model === 'orderRefund' && method === 'updateMany') return { count: updateManyCount };
              if (model === 'orderRefund' && method === 'update') return { ...currentRefund, status: 'SUCCEEDED', id: currentRefund.id };
              if (model === 'orderRefund' && method === 'create') return { id: `created-${calls.filter((c) => c === 'orderRefund.create').length}` };
              if (model === 'orderRefund' && method === 'findMany') return refundRowsForWebhook;
              return null;
            };
          },
        },
      );
    },
  },
);

/** What `tx.orderRefund.findMany` returns inside `recordMpRefundsData`. */
let refundRowsForWebhook: Array<Record<string, unknown>> = [];

mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
  },
}));
mock.module('mercadopago', () => ({
  PaymentRefund: class {
    async create() {
      calls.push('step: mp refund create');
      if ('error' in mpAnswer) throw mpAnswer.error;
      return mpAnswer;
    }
  },
  MercadoPagoConfig: class {
    constructor(_opts: unknown) {}
  },
}));
mock.module('@/features/marketplace/data/get-store-mp-connection.data', () => ({
  getStoreMpConnectionData: async () => (mpConnected ? { status: 'CONNECTED', accessTokenEncrypted: 'encrypted' } : null),
}));
mock.module('@/features/marketplace/utils/token-encryption', () => ({ decryptToken: () => 'token', encryptToken: () => 'encrypted' }));
mock.module('@/features/marketplace/utils/get-mercadopago-config-for-token', () => ({ getMercadoPagoConfigForToken: () => ({}) }));
mock.module('@/features/marketplace/data/find-captured-mp-order-payment.data', () => ({
  findCapturedMpOrderPaymentData: async () => ({ id: PAYMENT_ID, mpPaymentId: '999', amount: new Prisma.Decimal(300), currency: 'ARS' }),
}));
mock.module('@/features/marketplace/data/find-pending-mp-api-refund.data', () => ({
  findPendingMpApiRefundData: async () => pendingReservation,
}));
mock.module('@/features/marketplace/data/create-pending-mp-api-refund.data', () => ({
  createPendingMpApiRefundData: async () => pendingReservation,
}));
mock.module('@/features/sales/data/refund-return-branch.data', () => ({ assertRefundReturnBranchData: async () => {} }));
mock.module('@/features/sales/data/find-order-refund-by-mp-refund-id.data', () => ({
  findOrderRefundByMpRefundIdData: async () => {
    calls.push('step: find refund by mp id');
    return webhookRefund;
  },
}));
mock.module('@/features/sales/data/has-order-refund-items.data', () => ({ hasOrderRefundItemsData: async () => false }));
mock.module('@/features/sales/data/get-order-for-refund.data', () => ({ getOrderForRefundData: async () => null }));
mock.module('@/features/sales/data/recalculate-order-payment-status.data', () => ({
  recalculateOrderPaymentStatus: async () => {
    calls.push('step: recalc');
    return 'REFUNDED';
  },
}));
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: (event: Record<string, unknown>) => {
    calls.push('step: notifyCashEvent');
    notified.push(event);
  },
}));

const { recordMpReversalAdjustmentData } = await import('@/features/cash-registers/data/record-mp-reversal-adjustment.data');
const { recordMpRefundsData } = await import('@/features/sales/data/record-mp-refunds.data');
const { processMpRefundService } = await import('@/features/marketplace/services/process-mp-refund.service');
const { lockOrderForUpdateData } = await import('@/features/sales/data/lock-order-for-update.data');
const { ORDER_ERROR_MESSAGES } = await import('@/features/sales/constants/messages');

const ORDER_LOCK = '$executeRaw: SELECT 1 FROM orders WHERE id = ? FOR UPDATE';
const SHIFT_SHARE_LOCK = '$queryRaw: SELECT id, store_id, branch_id, register_id, status, opened_by_user_id FROM cash_shifts WHERE id = ? FOR SHARE';
const REFUND_READ = 'orderRefund.findUnique';
const INSERT_PREFIX = '$executeRaw: INSERT INTO cash_shift_adjustments';

const isInsert = (call: string) => call.startsWith(INSERT_PREFIX);

async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

/** No lock of this file's paths ever asks FOR UPDATE on a cash row or an employee. */
function expectNoForUpdateOnCashRows() {
  for (const call of calls.filter((entry) => entry.startsWith('$queryRaw') || entry.startsWith('$executeRaw'))) {
    if (/cash_shifts|cash_registers|cash_movements|cash_supplier_payments|store_employees/.test(call)) {
      expect(call).not.toContain('FOR UPDATE');
    }
  }
}

/** Calls with the order lock and the lock timeout set aside, the part this stage cares about. */
const afterOrderLock = () => calls.slice(calls.lastIndexOf(ORDER_LOCK) + 1);

beforeEach(() => {
  calls = [];
  notified = [];
  lastInsert = null;
  refundRow = { status: 'SUCCEEDED', amount: new Prisma.Decimal(300), payment: { cashShiftId: SHIFT_ID, method: 'MERCADOPAGO', customKey: null } };
  shiftRow = { status: 'CLOSED' };
  insertedRows = 1;
  updateManyCount = 1;
  currentRefund = { id: 'refund-1', orderPaymentId: PAYMENT_ID, status: 'PENDING', amount: new Prisma.Decimal(300), metadata: { total: true, items: [], returnToStock: false } };
  webhookRefund = null;
  pendingReservation = {
    id: 'refund-1',
    orderPaymentId: PAYMENT_ID,
    amount: new Prisma.Decimal(300),
    idempotencyKey: 'key-1',
    // Older than the in-flight window: the service resumes it instead of reserving a new one
    createdAt: new Date(Date.now() - 60 * 60 * 1000),
    metadata: { total: true, items: [], returnToStock: false, returnBranchId: null, actorUserId: 'user-1' },
  };
  mpAnswer = { id: 555, amount: 300 };
  mpConnected = true;
  refundRowsForWebhook = [];
});

describe('recordMpReversalAdjustmentData: orden de bloqueos del helper', () => {
  const run = () => recordMpReversalAdjustmentData(fakeTx as never, 'refund-1');

  it('turno cerrado: lee el reembolso → turno SHARE → INSERT … ON CONFLICT (order_refund_id) DO NOTHING, en ese orden exacto', async () => {
    const result = await run();

    expect(calls).toEqual([REFUND_READ, SHIFT_SHARE_LOCK, expect.stringContaining(INSERT_PREFIX)]);
    expect(calls[2]).toContain('ON CONFLICT (order_refund_id) DO NOTHING');
    expect(result).toEqual({ wrote: true, shiftId: SHIFT_ID });
    expectNoForUpdateOnCashRows();
  });

  it('el INSERT lleva −monto del reembolso en el método del pago, el reembolso, el pago y la orden', async () => {
    await run();

    const values = lastInsert!.values;
    expect(values).toContain(SHIFT_ID);
    expect(values).toContain('refund-1');
    expect(values).toContain(PAYMENT_ID);
    expect(values).toContain(ORDER_ID);
    expect(values).toContain('MERCADOPAGO');
    const amount = values.find((value) => value instanceof Prisma.Decimal) as Prisma.Decimal;
    expect(amount.toNumber()).toBe(-300);
  });

  it('ningún insert aparece antes del bloqueo del turno', async () => {
    await run();

    expect(calls.findIndex(isInsert)).toBeGreaterThan(calls.indexOf(SHIFT_SHARE_LOCK));
    expect(calls.indexOf(SHIFT_SHARE_LOCK)).toBeGreaterThan(calls.indexOf(REFUND_READ));
  });

  it('turno abierto: toma el SHARE y no escribe nada (el cierre lo va a contar)', async () => {
    shiftRow = { status: 'OPEN' };

    const result = await run();

    expect(calls).toEqual([REFUND_READ, SHIFT_SHARE_LOCK]);
    expect(result).toEqual({ wrote: false, shiftId: null });
  });

  it('turno en CONFLICT (etapa 19): no escribe, como un turno abierto', async () => {
    shiftRow = { status: 'CONFLICT' };

    expect(await run()).toEqual({ wrote: false, shiftId: null });
    expect(calls.some(isInsert)).toBe(false);
  });

  it('pago sin turno: ninguna consulta de cajas, solo la lectura del reembolso', async () => {
    refundRow = { ...refundRow!, payment: { cashShiftId: null, method: 'MERCADOPAGO', customKey: null } };

    const result = await run();

    expect(calls).toEqual([REFUND_READ]);
    expect(calls.some((call) => call.includes('cash_shifts') || call.includes('cash_registers'))).toBe(false);
    expect(result).toEqual({ wrote: false, shiftId: null });
  });

  it('reembolso que no está SUCCEEDED (PENDING o FAILED): no mira el turno ni escribe', async () => {
    for (const status of ['PENDING', 'FAILED']) {
      calls = [];
      refundRow = { ...refundRow!, status };

      expect(await run()).toEqual({ wrote: false, shiftId: null });
      expect(calls).toEqual([REFUND_READ]);
    }
  });

  it('reembolso inexistente: no hace nada', async () => {
    refundRow = null;

    expect(await run()).toEqual({ wrote: false, shiftId: null });
    expect(calls).toEqual([REFUND_READ]);
  });

  it('el turno ya no existe: no escribe', async () => {
    shiftRow = null;

    expect(await run()).toEqual({ wrote: false, shiftId: null });
    expect(calls.some(isInsert)).toBe(false);
  });

  it('ON CONFLICT no insertó (otro camino ya escribió el ajuste): devuelve wrote=false y sin turno', async () => {
    insertedRows = 0;

    const result = await run();

    expect(calls.some(isInsert)).toBe(true);
    expect(result).toEqual({ wrote: false, shiftId: null });
  });

  it('un pago "Otro" lleva su clave y etiqueta propia en el ajuste', async () => {
    refundRow = { ...refundRow!, payment: { cashShiftId: SHIFT_ID, method: 'OTHER', customKey: 'vale' } };

    await run();

    expect(lastInsert!.values).toContain('OTHER');
    expect(lastInsert!.values).toContain('vale');
  });
});

describe('recordMpRefundsData (webhook): el helper en los pasos 1 y 2', () => {
  const input = (overrides: Record<string, unknown> = {}) =>
    ({
      orderId: ORDER_ID,
      orderPaymentId: PAYMENT_ID,
      paymentAmount: new Prisma.Decimal(300),
      currency: 'ARS',
      mpStatus: 'approved',
      refundedCents: 30000,
      mpRefunds: [],
      ...overrides,
    }) as never;

  const webhook = async (overrides: Record<string, unknown> = {}) => {
    const tx = fakeTx as never;
    await lockOrderForUpdateData(tx, ORDER_ID);
    return recordMpRefundsData(tx, input(overrides));
  };

  it('paso 1 (cierra la reserva PENDING): orden → update a SUCCEEDED → lee el reembolso → turno SHARE → insert', async () => {
    refundRowsForWebhook = [
      { id: 'refund-1', status: 'PENDING', idempotencyKey: 'key-1', amount: new Prisma.Decimal(300), mpRefundId: null, metadata: {} },
    ];

    const result = await webhook({ mpRefunds: [{ id: 777, amount: 300, status: 'approved' }] });

    expect(calls).toEqual([ORDER_LOCK, 'orderRefund.findMany', 'orderRefund.update', REFUND_READ, SHIFT_SHARE_LOCK, expect.stringContaining(INSERT_PREFIX)]);
    expect(result).toEqual({ closedPending: true, recordedCents: 0, reversalShiftIds: [SHIFT_ID] });
    expectNoForUpdateOnCashRows();
  });

  it('paso 2 (registra lo que falta): orden → crea la fila → lee el reembolso → turno SHARE → insert', async () => {
    refundRowsForWebhook = [];

    const result = await webhook();

    expect(calls).toEqual([ORDER_LOCK, 'orderRefund.findMany', 'orderRefund.create', REFUND_READ, SHIFT_SHARE_LOCK, expect.stringContaining(INSERT_PREFIX)]);
    expect(result).toEqual({ closedPending: false, recordedCents: 30000, reversalShiftIds: [SHIFT_ID] });
  });

  it('paso 2 con dos reembolsos de MP: el helper corre una vez por fila creada, y el turno se avisa una sola vez', async () => {
    refundRowsForWebhook = [];

    const result = await webhook({
      refundedCents: 30000,
      mpRefunds: [
        { id: 1, amount: 100, status: 'approved' },
        { id: 2, amount: 200, status: 'approved' },
      ],
    });

    expect(calls.filter((call) => call === 'orderRefund.create')).toHaveLength(2);
    expect(calls.filter(isInsert)).toHaveLength(2);
    expect(calls.filter((call) => call === SHIFT_SHARE_LOCK)).toHaveLength(2);
    expect(result.recordedCents).toBe(30000);
    expect(result.reversalShiftIds).toEqual([SHIFT_ID]);
    // Each insert comes after its own row was created
    for (const [index, call] of calls.entries()) {
      if (isInsert(call)) expect(calls.slice(0, index).filter((c) => c === 'orderRefund.create').length).toBeGreaterThan(0);
    }
  });

  it('contracargo: una fila sin id por todo el pago, con su ajuste', async () => {
    refundRowsForWebhook = [];

    const result = await webhook({ mpStatus: 'charged_back', refundedCents: 0 });

    expect(result).toEqual({ closedPending: false, recordedCents: 30000, reversalShiftIds: [SHIFT_ID] });
    expect(calls.filter(isInsert)).toHaveLength(1);
  });

  it('turno abierto: el helper toma el SHARE pero no hay ajuste ni turno que avisar', async () => {
    shiftRow = { status: 'OPEN' };

    const result = await webhook();

    expect(calls).toContain(SHIFT_SHARE_LOCK);
    expect(calls.some(isInsert)).toBe(false);
    expect(result.reversalShiftIds).toEqual([]);
    expect(result.recordedCents).toBe(30000);
  });

  it('el ajuste ya existía (ON CONFLICT no insertó): el turno no se avisa de nuevo', async () => {
    insertedRows = 0;

    const result = await webhook();

    expect(calls.some(isInsert)).toBe(true);
    expect(result.reversalShiftIds).toEqual([]);
  });

  it('pago sin turno: ninguna consulta de cajas', async () => {
    refundRow = { ...refundRow!, payment: { cashShiftId: null, method: 'MERCADOPAGO', customKey: null } };

    const result = await webhook();

    expect(calls.some((call) => call.includes('cash_shifts') || call.includes('cash_registers'))).toBe(false);
    expect(result.reversalShiftIds).toEqual([]);
  });

  it('ya registrado por completo: no crea fila ni llama al helper', async () => {
    refundRowsForWebhook = [{ id: 'refund-1', status: 'SUCCEEDED', idempotencyKey: null, amount: new Prisma.Decimal(300), mpRefundId: '777', metadata: {} }];

    const result = await webhook({ mpRefunds: [{ id: 777, amount: 300, status: 'approved' }] });

    expect(calls).toEqual([ORDER_LOCK, 'orderRefund.findMany']);
    expect(result).toEqual({ closedPending: false, recordedCents: 0, reversalShiftIds: [] });
  });
});

describe('processMpRefundService (Lanzate): el helper en el paso 3 y en "ya reembolsado"', () => {
  const refund = () => processMpRefundService(ORDER_ID, STORE_ID, { actorUserId: 'user-1' });
  const alreadyRefundedError = { status: 400, cause: [{ code: '4296', description: 'already refunded' }] };

  it('rama 1, cierra la reserva: orden → fila → (MP id) → update SUCCEEDED → helper (turno SHARE → insert) → recálculo → aviso', async () => {
    await refund();

    expect(afterOrderLock()).toEqual([
      'orderRefund.findUniqueOrThrow',
      'step: find refund by mp id',
      'orderRefund.update',
      REFUND_READ,
      SHIFT_SHARE_LOCK,
      expect.stringContaining(INSERT_PREFIX),
      'step: recalc',
      'step: notifyCashEvent',
    ]);
    expect(notified).toEqual([expect.objectContaining({ kind: 'LATE_ADJUSTMENT', storeId: STORE_ID, shiftId: SHIFT_ID, adjustmentKind: 'MP_REVERSAL', orderId: ORDER_ID, actorUserId: null })]);
    expectNoForUpdateOnCashRows();
  });

  it('el helper va después de dejar la fila SUCCEEDED y antes del resto del registro (recálculo)', async () => {
    await refund();

    const update = calls.indexOf('orderRefund.update');
    const shiftLock = calls.indexOf(SHIFT_SHARE_LOCK);
    expect(calls.indexOf(ORDER_LOCK)).toBeLessThan(update);
    expect(update).toBeLessThan(calls.indexOf(REFUND_READ));
    expect(shiftLock).toBeLessThan(calls.findIndex(isInsert));
    expect(calls.findIndex(isInsert)).toBeLessThan(calls.indexOf('step: recalc'));
  });

  it('rama 2, adopta la fila del webhook (con su ajuste ya escrito): borra la reserva y el helper corre sobre la fila adoptada sin escribir ni avisar', async () => {
    webhookRefund = { id: 'webhook-row', orderPaymentId: PAYMENT_ID, amount: new Prisma.Decimal(300) };
    insertedRows = 0;

    await refund();

    expect(afterOrderLock()).toEqual([
      'orderRefund.findUniqueOrThrow',
      'step: find refund by mp id',
      'orderRefund.delete',
      REFUND_READ,
      SHIFT_SHARE_LOCK,
      expect.stringContaining(INSERT_PREFIX),
      'step: recalc',
    ]);
    expect(notified).toEqual([]);
    expect(calls).not.toContain('orderRefund.update');
  });

  it('rama 3, la reserva ya estaba SUCCEEDED (la cerró el paso 1 del webhook): no actualiza, el helper corre igual y no escribe', async () => {
    currentRefund = { ...currentRefund, status: 'SUCCEEDED' };
    webhookRefund = { id: currentRefund.id, orderPaymentId: PAYMENT_ID, amount: new Prisma.Decimal(300) };
    insertedRows = 0;

    await refund();

    expect(calls).not.toContain('orderRefund.update');
    expect(calls).not.toContain('orderRefund.delete');
    expect(calls).toContain(REFUND_READ);
    expect(calls).toContain(SHIFT_SHARE_LOCK);
    expect(notified).toEqual([]);
  });

  it('turno abierto: el helper toma el SHARE y no escribe ni avisa', async () => {
    shiftRow = { status: 'OPEN' };

    await refund();

    expect(calls).toContain(SHIFT_SHARE_LOCK);
    expect(calls.some(isInsert)).toBe(false);
    expect(notified).toEqual([]);
  });

  it('pago sin turno: ninguna consulta de cajas ni aviso', async () => {
    refundRow = { ...refundRow!, payment: { cashShiftId: null, method: 'MERCADOPAGO', customKey: null } };

    await refund();

    expect(calls.some((call) => call.includes('cash_shifts') || call.includes('cash_registers'))).toBe(false);
    expect(notified).toEqual([]);
  });

  it('"ya reembolsado" de todo el pago: orden → updateMany a SUCCEEDED → helper (turno SHARE → insert) → recálculo → aviso → lanza MP_REFUND_ALREADY_REFUNDED', async () => {
    mpAnswer = { error: alreadyRefundedError };

    const error = await rejectionOf(refund());

    expect(error).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED);
    expect(afterOrderLock()).toEqual([
      'orderRefund.updateMany',
      REFUND_READ,
      SHIFT_SHARE_LOCK,
      expect.stringContaining(INSERT_PREFIX),
      'step: recalc',
      'step: notifyCashEvent',
    ]);
    expect(notified).toEqual([expect.objectContaining({ kind: 'LATE_ADJUSTMENT', shiftId: SHIFT_ID, adjustmentKind: 'MP_REVERSAL', orderId: ORDER_ID })]);
    expectNoForUpdateOnCashRows();
  });

  it('"ya reembolsado" y el webhook ya había cerrado la fila (updateMany no cambió nada): el helper no corre y no hay aviso', async () => {
    mpAnswer = { error: alreadyRefundedError };
    updateManyCount = 0;

    expect(await rejectionOf(refund())).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED);

    expect(calls).not.toContain(REFUND_READ);
    expect(calls).not.toContain(SHIFT_SHARE_LOCK);
    expect(notified).toEqual([]);
  });

  it('"ya reembolsado" de una parte: la reserva pasa a FAILED, el helper no corre y no hay ajuste', async () => {
    mpAnswer = { error: alreadyRefundedError };
    pendingReservation = { ...pendingReservation, metadata: { total: false, items: [], returnToStock: false, returnBranchId: null, actorUserId: 'user-1' } };

    expect(await rejectionOf(refund())).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED);

    expect(calls).toContain('orderRefund.updateMany');
    expect(calls).not.toContain(REFUND_READ);
    expect(calls.some(isInsert)).toBe(false);
    expect(notified).toEqual([]);
  });

  it('"ya reembolsado" con el turno abierto: toma el SHARE, no escribe y no avisa', async () => {
    mpAnswer = { error: alreadyRefundedError };
    shiftRow = { status: 'OPEN' };

    expect(await rejectionOf(refund())).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED);

    expect(calls).toContain(SHIFT_SHARE_LOCK);
    expect(calls.some(isInsert)).toBe(false);
    expect(notified).toEqual([]);
  });

  it('Mercado Pago rechaza el reembolso (error definitivo): ninguna consulta de cajas', async () => {
    mpAnswer = { error: { status: 400, cause: [{ code: '2000', description: 'nope' }] } };

    await rejectionOf(refund());

    expect(calls).not.toContain(REFUND_READ);
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
  });

  it('Mercado Pago no contesta (timeout): la reserva queda PENDING y el helper no corre', async () => {
    mpAnswer = { error: new TypeError('fetch failed') };

    expect(await rejectionOf(refund())).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_UNCONFIRMED);

    expect(calls).not.toContain(REFUND_READ);
    expect(notified).toEqual([]);
  });
});
