/**
 * Reembolsos y contracargos de Mercado Pago de pagos con turno — contra la base
 * de pruebas (spec §4.11, §5.1 filas 12a a 13b, §9; tasks.md etapa 8b)
 *
 * Un pago de MP cobrado en un turno que ya se cerró y que después se reembolsa
 * (desde Lanzate, desde el panel de MP, o un contracargo) deja un solo ajuste
 * `MP_REVERSAL` (−monto, método del pago, `orderRefundId` único), llegue por donde
 * llegue y en el orden en que lleguen:
 * - webhook por el paso 1 (cierra la reserva de Lanzate) y después Lanzate;
 * - webhook por el paso 2 (registra lo que falta) y después Lanzate (fila adoptada;
 *   estado armado a mano: con una reserva en vuelo el servidor no genera esa
 *   secuencia), y el mismo webhook dos veces;
 * - Lanzate primero y después el webhook;
 * - "ya reembolsado" desde el panel de MP, con el webhook antes y después, y con
 *   un reembolso parcial.
 * - Turno todavía abierto: ningún ajuste ni aviso, y el cierre cuenta el reembolso.
 * - Contracargo (y contracargo después de un reembolso parcial), reembolsos
 *   parciales de Lanzate, pago sin turno (nada escrito), reembolso que no está
 *   SUCCEEDED (nada escrito), idempotencia del helper, aviso `LATE_ADJUSTMENT`
 *   solo del llamado que insertó.
 * - Carreras reales: helper vs cierre del mismo turno (determinista y cinco
 *   rondas libres) y webhook vs Lanzate registrando el mismo reembolso.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db`
 * (agent-os/test-database.md). Todo se limpia filtrando por el dueño de la
 * tienda de prueba. Los servicios se llaman directo (`requireAuth` necesita el
 * contexto de una request de Next); solo `mercadopago` y el aviso de caja están
 * reemplazados. Sin `expect().rejects`: se cuelga bun con Prisma.
 */

import { AccountType, Prisma } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

setDefaultTimeout(120000);

process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');

// --- MP PaymentRefund.create mock: one scripted response per call ---
type ScriptedResponse = {
  /** Runs before answering, e.g. the webhook arriving while MP answers. */
  before?: () => Promise<unknown>;
  result: { id: number; amount?: number } | { error: unknown };
};
let responses: ScriptedResponse[] = [];
let mpCalls = 0;

mock.module('mercadopago', () => ({
  PaymentRefund: class {
    async create() {
      mpCalls += 1;
      const next = responses.shift();
      if (!next) throw new Error('unexpected PaymentRefund.create call');
      if (next.before) await next.before();
      if ('error' in next.result) throw next.result.error;
      return next.result;
    }
  },
  MercadoPagoConfig: class {
    constructor(_opts: unknown) {}
  },
}));

// Every cash event, so the tests can count the LATE_ADJUSTMENT notices
let events: Array<Record<string, unknown>> = [];
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: (event: Record<string, unknown>) => {
    events.push(event);
  },
}));

import type { MPPaymentRefund } from '@/features/billing/types/billing';
import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import type { CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data';
import { prisma } from '@/lib/prisma';

const { closeCashShiftService } = await import('@/features/cash-registers/services/close-cash-shift.service');
const { openCashShiftService } = await import('@/features/cash-registers/services/open-cash-shift.service');
const { recordMpReversalAdjustmentData } = await import('@/features/cash-registers/data/record-mp-reversal-adjustment.data');
const { processMpRefundService } = await import('@/features/marketplace/services/process-mp-refund.service');
const { applyMpPaymentToOrderService } = await import('@/features/sales/services/apply-mp-payment-to-order.service');
const { encryptToken } = await import('@/features/marketplace/utils/token-encryption');
const { ORDER_ERROR_MESSAGES } = await import('@/features/sales/constants/messages');

const OWNER_EMAIL = 'mp-reversal-adjustment-owner@test.com';
const EMPLOYEE_EMAILS = {
  cashier: 'mp-reversal-adjustment-cashier@test.com',
  supervisor: 'mp-reversal-adjustment-supervisor@test.com',
} as const;
type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const SELLER_ID = 'seller-mp-reversal-adjustment';
const AMOUNT = 300;

let ownerId: string;
const employeeIds = {} as Record<EmployeeKey, string>;
let branchId: string;
let registerId: string;
let saleNumber = 100;
/** MP refund and payment ids are unique across the whole table: each run uses its own range. */
let nextMpId = Date.now() * 10;

async function cleanup() {
  const orderWhere = { order: { store: { owner: { email: OWNER_EMAIL } } } };
  const storeWhere = { store: { owner: { email: OWNER_EMAIL } } };
  await prisma.orderEvent.deleteMany({ where: orderWhere });
  await prisma.orderRefund.deleteMany({ where: orderWhere });
  await prisma.orderPayment.deleteMany({ where: orderWhere });
  await prisma.order.deleteMany({ where: storeWhere });
  await prisma.cashMovement.deleteMany({ where: storeWhere });
  await prisma.cashShift.deleteMany({ where: storeWhere });
  await prisma.cashRegister.deleteMany({ where: storeWhere });
  await prisma.storeCashSettings.deleteMany({ where: storeWhere });
  await prisma.storeMercadoPagoConnection.deleteMany({ where: storeWhere });
  await prisma.storeEmployee.deleteMany({ where: storeWhere });
  await prisma.branch.deleteMany({ where: storeWhere });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)] } } });
}

function supervisorActor(): CashShiftActor {
  return { userId: employeeIds.supervisor, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: true };
}

/** Closes whatever is open in the store, so each scenario starts with nobody on a shift. */
async function closeAllShifts() {
  await prisma.cashShift.updateMany({
    where: { storeId: STORE_ID, status: 'OPEN' },
    data: { status: 'CLOSED', closedAt: new Date(), closeKind: 'COUNTED', closingExpectedCash: 0, closingCountedCash: 0, closingDifference: 0, closedByUserId: ownerId },
  });
}

async function openShift() {
  // A close leaves the counted cash in the register: opening with 0 would ask for a reason
  await prisma.cashRegister.updateMany({ where: { storeId: STORE_ID }, data: { lastClosedCash: 0 } });
  return openCashShiftService({ storeId: STORE_ID, branchId, registerId, countedCash: 0 }, { userId: employeeIds.cashier, isOwner: false });
}

/** Closes a shift through the real service (a supervisor closing, so there is no blind-close step). */
function closeShift(shiftId: string) {
  return closeCashShiftService({ shiftId, storeId: STORE_ID, registerId, countedCash: 0, differenceReason: 'prueba', withdrawal: 0 }, supervisorActor());
}

type Scenario = { orderId: string; paymentId: string; mpPaymentId: string; shiftId: string | null };

/** A paid $300 order with one CAPTURED MP payment, attached to `shiftId` (or to none). Built directly: the sale path is not under test. */
async function createMpPayment(shiftId: string | null, amount = AMOUNT): Promise<Scenario> {
  saleNumber += 1;
  const mpPaymentId = `mp-reversal-${++nextMpId}`;
  const order = await prisma.order.create({
    data: {
      storeId: STORE_ID,
      branchId,
      channel: 'POS',
      saleNumber,
      userId: ownerId,
      subtotal: new Prisma.Decimal(amount),
      total: new Prisma.Decimal(amount),
      paidTotal: new Prisma.Decimal(amount),
      paymentStatus: 'PAID',
    },
  });
  const payment = await prisma.orderPayment.create({
    data: {
      orderId: order.id,
      method: 'MERCADOPAGO',
      provider: 'MERCADOPAGO',
      status: 'CAPTURED',
      amount: new Prisma.Decimal(amount),
      paidAt: new Date(),
      mpPaymentId,
      mpStatus: 'approved',
      cashShiftId: shiftId,
    },
  });
  return { orderId: order.id, paymentId: payment.id, mpPaymentId, shiftId };
}

/** A shift that already closed, with an MP payment of $300 collected in it. */
async function closedShiftScenario(amount = AMOUNT): Promise<Scenario & { shiftId: string }> {
  await closeAllShifts();
  const shift = await openShift();
  const scenario = await createMpPayment(shift.shiftId, amount);
  await closeShift(shift.shiftId);
  return { ...scenario, shiftId: shift.shiftId };
}

/** A shift that is still open, with an MP payment of $300 collected in it. */
async function openShiftScenario(): Promise<Scenario & { shiftId: string }> {
  await closeAllShifts();
  const shift = await openShift();
  const scenario = await createMpPayment(shift.shiftId);
  return { ...scenario, shiftId: shift.shiftId };
}

/** What the webhook does once it has fetched the payment from Mercado Pago. */
function webhook(
  scenario: Scenario,
  mp: { status?: 'approved' | 'refunded' | 'charged_back'; refunded?: number; refunds?: MPPaymentRefund[] },
) {
  return applyMpPaymentToOrderService({
    storeId: STORE_ID,
    mpSellerUserId: SELLER_ID,
    mpPayment: {
      id: scenario.mpPaymentId,
      status: mp.status ?? 'refunded',
      status_detail: 'test',
      transaction_amount: AMOUNT,
      transaction_amount_refunded: mp.refunded ?? 0,
      refunds: mp.refunds,
      currency_id: 'ARS',
    },
  });
}

/** The webhook reporting one approved refund of `amount`, `refunded` being MP's refunded total so far. */
const reports = (scenario: Scenario, mpRefundId: number, amount = AMOUNT, refunded = amount) =>
  webhook(scenario, { status: refunded >= AMOUNT ? 'refunded' : 'approved', refunded, refunds: [{ id: mpRefundId, amount, status: 'approved' }] });

const lanzateRefunds = (scenario: Scenario, amount?: number) =>
  processMpRefundService(scenario.orderId, STORE_ID, { actorUserId: ownerId, amount: amount === undefined ? undefined : new Prisma.Decimal(amount) });

const ok = (amount: number, id = ++nextMpId) => ({ result: { id, amount } });
const alreadyRefundedAnswer = () => ({ result: { error: { status: 400, cause: [{ code: '4296', description: 'payment already refunded' }] } } });

/** Awaits a promise and returns its error message, or null. Not `expect().rejects`: it hangs bun with Prisma. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error)?.message ?? 'rejected';
  }
}

const refundsOf = (orderId: string) => prisma.orderRefund.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } });
const adjustmentsOfShift = (shiftId: string) => prisma.cashShiftAdjustment.findMany({ where: { shiftId }, orderBy: [{ createdAt: 'asc' }, { amount: 'asc' }] });
const adjustmentsOfOrder = (orderId: string) => prisma.cashShiftAdjustment.findMany({ where: { orderId }, orderBy: [{ createdAt: 'asc' }, { amount: 'asc' }] });
const lateAdjustmentNotices = (orderId: string) => events.filter((event) => event.kind === 'LATE_ADJUSTMENT' && event.orderId === orderId);

/** Waits until some backend of this database is waiting on a lock while running a statement on cash_shifts. */
async function waitForShiftLockWaiter() {
  for (let attempt = 0; attempt < 100; attempt++) {
    const rows = await prisma.$queryRaw<{ waiting: bigint }[]>(Prisma.sql`
      SELECT COUNT(*) AS waiting
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND wait_event_type = 'Lock'
        AND query ILIKE '%cash_shifts%'
    `);
    if (Number(rows[0]?.waiting ?? 0) > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('the close never blocked on the shift row');
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'mpreversaladjustmentowner', supabaseId: 'mp-reversal-adjustment-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: owner.id, accountType: AccountType.ENTERPRISE } });

  const store = await prisma.store.create({
    data: { id: STORE_ID, name: 'MP Reversal Adjustment Store', subdomain: 'mp-reversal-adjustment-test-store', ownerId: owner.id },
  });
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });
  branchId = branch.id;
  registerId = (await prisma.cashRegister.create({ data: { storeId: store.id, branchId: branch.id, name: 'R1' } })).id;
  await prisma.storeCashSettings.create({ data: { storeId: store.id, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });
  await prisma.storeMercadoPagoConnection.create({
    data: { storeId: store.id, status: 'CONNECTED', accessTokenEncrypted: encryptToken('fake-access-token') },
  });

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({ data: { email: EMPLOYEE_EMAILS[key], username: `mpreversaladjustment${key}`, supabaseId: `mp-reversal-adjustment-${key}` } });
    employeeIds[key] = user.id;
  }
  await prisma.storeEmployee.createMany({
    data: [
      { storeId: store.id, userId: employeeIds.cashier, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      { storeId: store.id, userId: employeeIds.supervisor, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true, can_supervise_cash_registers: true },
    ],
  });
});

afterAll(async () => {
  await cleanup();
});

beforeEach(() => {
  responses = [];
  mpCalls = 0;
  events = [];
});

describe('un solo ajuste MP_REVERSAL por reembolso, en cada orden de llegada (turno cerrado)', () => {
  it('webhook por el paso 1 (cierra la reserva) y después Lanzate: una fila, un ajuste, un aviso', async () => {
    const s = await closedShiftScenario();
    const mpRefundId = ++nextMpId;
    responses = [{ before: () => reports(s, mpRefundId), result: { id: mpRefundId, amount: AMOUNT } }];

    await lanzateRefunds(s);

    const refunds = await refundsOf(s.orderId);
    expect(refunds.map((r) => [r.status, r.amount.toNumber(), r.mpRefundId])).toEqual([['SUCCEEDED', AMOUNT, String(mpRefundId)]]);
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0]).toMatchObject({
      kind: 'MP_REVERSAL',
      method: 'MERCADOPAGO',
      orderId: s.orderId,
      orderPaymentId: s.paymentId,
      orderRefundId: refunds[0].id,
      actorUserId: null,
      customKey: null,
    });
    expect(adjustments[0].amount.toNumber()).toBe(-AMOUNT);
    expect(lateAdjustmentNotices(s.orderId)).toEqual([expect.objectContaining({ shiftId: s.shiftId, adjustmentKind: 'MP_REVERSAL', actorUserId: null })]);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: s.orderId } })).paymentStatus).toBe('REFUNDED');
  });

  it('webhook por el paso 2 (sin reserva) y después el mismo webhook otra vez: un ajuste y un aviso', async () => {
    const s = await closedShiftScenario();
    const mpRefundId = ++nextMpId;

    await reports(s, mpRefundId);
    await reports(s, mpRefundId);

    const refunds = await refundsOf(s.orderId);
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({ status: 'SUCCEEDED', mpRefundId: String(mpRefundId) });
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0]).toMatchObject({ kind: 'MP_REVERSAL', orderRefundId: refunds[0].id, method: 'MERCADOPAGO' });
    expect(adjustments[0].amount.toNumber()).toBe(-AMOUNT);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
  });

  it('webhook por el paso 2 y después Lanzate (fila adoptada, estado armado a mano): se borra la reserva, queda la fila del webhook con su único ajuste y sin aviso nuevo', async () => {
    const s = await closedShiftScenario();
    const mpRefundId = ++nextMpId;
    await reports(s, mpRefundId);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
    const [webhookRow] = await refundsOf(s.orderId);
    // A reservation Lanzate left PENDING (timeout) before the webhook recorded the refund on its own row
    await prisma.orderRefund.create({
      data: {
        orderId: s.orderId,
        orderPaymentId: s.paymentId,
        amount: new Prisma.Decimal(AMOUNT),
        status: 'PENDING',
        reason: 'mp_api_refund',
        idempotencyKey: `key-${mpRefundId}`,
        createdAt: new Date(Date.now() - 60 * 60 * 1000),
        metadata: { source: 'mp_api_refund', total: true, items: [], returnToStock: false, returnBranchId: null, actorUserId: ownerId },
      },
    });
    responses = [ok(AMOUNT, mpRefundId)];

    const result = await processMpRefundService(s.orderId, STORE_ID, { actorUserId: ownerId });

    expect(result.mpRefundId).toBe(String(mpRefundId));
    const refunds = await refundsOf(s.orderId);
    expect(refunds.map((r) => r.id)).toEqual([webhookRow.id]);
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].orderRefundId).toBe(webhookRow.id);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
  });

  it('Lanzate primero y después el webhook: el webhook ve la fila y no suma otra; un ajuste y un aviso (el de Lanzate)', async () => {
    const s = await closedShiftScenario();
    const mpRefundId = ++nextMpId;
    responses = [ok(AMOUNT, mpRefundId)];

    await lanzateRefunds(s);
    expect(mpCalls).toBe(1);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
    await reports(s, mpRefundId);

    const refunds = await refundsOf(s.orderId);
    expect(refunds.map((r) => [r.status, r.mpRefundId])).toEqual([['SUCCEEDED', String(mpRefundId)]]);
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].orderRefundId).toBe(refunds[0].id);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
  });

  it('"ya reembolsado" desde el panel de MP y después el webhook: Lanzate cierra la reserva con el ajuste y el webhook no suma otro', async () => {
    const s = await closedShiftScenario();
    responses = [alreadyRefundedAnswer()];

    expect(await rejectionOf(lanzateRefunds(s))).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED);

    const afterLanzate = await refundsOf(s.orderId);
    expect(afterLanzate.map((r) => [r.status, r.amount.toNumber()])).toEqual([['SUCCEEDED', AMOUNT]]);
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(1);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);

    await reports(s, ++nextMpId);

    expect(await refundsOf(s.orderId)).toHaveLength(1);
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].orderRefundId).toBe(afterLanzate[0].id);
    expect(adjustments[0].amount.toNumber()).toBe(-AMOUNT);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
  });

  it('"ya reembolsado" con el webhook llegando antes: lo cierra el paso 1, Lanzate no cambia nada y hay un solo ajuste y un solo aviso', async () => {
    const s = await closedShiftScenario();
    const mpRefundId = ++nextMpId;
    responses = [{ before: () => reports(s, mpRefundId), result: alreadyRefundedAnswer().result }];

    expect(await rejectionOf(lanzateRefunds(s))).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED);

    const refunds = await refundsOf(s.orderId);
    expect(refunds.map((r) => [r.status, r.mpRefundId])).toEqual([['SUCCEEDED', String(mpRefundId)]]);
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].orderRefundId).toBe(refunds[0].id);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
  });

  it('"ya reembolsado" de una parte: la reserva queda FAILED sin ajuste, y lo que informa el webhook (paso 2) deja el único ajuste', async () => {
    const s = await closedShiftScenario();
    responses = [alreadyRefundedAnswer()];

    expect(await rejectionOf(lanzateRefunds(s, 100))).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED);

    expect((await refundsOf(s.orderId)).map((r) => [r.status, r.amount.toNumber()])).toEqual([['FAILED', 100]]);
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(0);
    expect(lateAdjustmentNotices(s.orderId)).toEqual([]);

    // The panel refunded the whole payment: the webhook records it
    await reports(s, ++nextMpId);

    const succeeded = (await refundsOf(s.orderId)).filter((r) => r.status === 'SUCCEEDED');
    expect(succeeded.map((r) => r.amount.toNumber())).toEqual([AMOUNT]);
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].orderRefundId).toBe(succeeded[0].id);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
  });
});

describe('turno todavía abierto', () => {
  it('webhook y reembolso de Lanzate: ningún ajuste ni aviso; el cierre cuenta el reembolso', async () => {
    const s = await openShiftScenario();
    const first = ++nextMpId;
    responses = [ok(100, first)];

    await lanzateRefunds(s, 100);
    await reports(s, ++nextMpId, 200, 300);

    const refunds = await refundsOf(s.orderId);
    expect(refunds.map((r) => [r.status, r.amount.toNumber()])).toEqual([['SUCCEEDED', 100], ['SUCCEEDED', 200]]);
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(0);
    expect(lateAdjustmentNotices(s.orderId)).toEqual([]);

    await closeShift(s.shiftId);

    const totals = await prisma.cashShiftMethodTotal.findMany({ where: { shiftId: s.shiftId, method: 'MERCADOPAGO' } });
    expect(totals).toHaveLength(1);
    expect(totals[0]).toMatchObject({ mpVerified: true });
    expect(totals[0].collected.toNumber()).toBe(AMOUNT);
    expect(totals[0].refunded.toNumber()).toBe(AMOUNT);
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(0);
  });

  it('"ya reembolsado" de todo el pago con el turno abierto: ni ajuste ni aviso', async () => {
    const s = await openShiftScenario();
    responses = [alreadyRefundedAnswer()];

    expect(await rejectionOf(lanzateRefunds(s))).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED);

    expect((await refundsOf(s.orderId)).map((r) => r.status)).toEqual(['SUCCEEDED']);
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(0);
    expect(lateAdjustmentNotices(s.orderId)).toEqual([]);
  });
});

describe('contracargo y reembolsos parciales (turno cerrado)', () => {
  it('contracargo: una fila sin id de MP por todo el pago, con su ajuste; el mismo aviso de MP dos veces no suma otro', async () => {
    const s = await closedShiftScenario();

    await webhook(s, { status: 'charged_back' });
    await webhook(s, { status: 'charged_back' });

    const refunds = await refundsOf(s.orderId);
    expect(refunds.map((r) => [r.status, r.amount.toNumber(), r.mpRefundId])).toEqual([['SUCCEEDED', AMOUNT, null]]);
    expect(refunds[0].reason).toContain('chargeback');
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0]).toMatchObject({ kind: 'MP_REVERSAL', method: 'MERCADOPAGO', orderRefundId: refunds[0].id });
    expect(adjustments[0].amount.toNumber()).toBe(-AMOUNT);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(1);
  });

  it('contracargo después de un reembolso parcial: un ajuste por cada fila (−100 y −200), cada uno con su reembolso', async () => {
    const s = await closedShiftScenario();

    await reports(s, ++nextMpId, 100, 100);
    await webhook(s, { status: 'charged_back' });

    const refunds = await refundsOf(s.orderId);
    expect(refunds.map((r) => r.amount.toNumber())).toEqual([100, 200]);
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments.map((a) => a.amount.toNumber()).sort((a, b) => a - b)).toEqual([-200, -100]);
    expect(new Set(adjustments.map((a) => a.orderRefundId))).toEqual(new Set(refunds.map((r) => r.id)));
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(2);
  });

  it('dos reembolsos parciales desde Lanzate: un ajuste por reembolso, por el monto de cada uno', async () => {
    const s = await closedShiftScenario();
    responses = [ok(100), ok(50)];

    await lanzateRefunds(s, 100);
    await lanzateRefunds(s, 50);

    const refunds = await refundsOf(s.orderId);
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(2);
    for (const refund of refunds) {
      const adjustment = adjustments.find((a) => a.orderRefundId === refund.id);
      expect(adjustment?.amount.toNumber()).toBe(-refund.amount.toNumber());
    }
    expect(adjustments.reduce((sum, a) => sum + a.amount.toNumber(), 0)).toBe(-150);
    expect(lateAdjustmentNotices(s.orderId)).toHaveLength(2);
  });

  it('el cierre ya congelado no se reescribe: solo se suma el ajuste', async () => {
    const s = await closedShiftScenario();
    const before = await prisma.cashShift.findUniqueOrThrow({ where: { id: s.shiftId } });
    const totalsBefore = await prisma.cashShiftMethodTotal.findMany({ where: { shiftId: s.shiftId }, orderBy: { method: 'asc' } });
    responses = [ok(AMOUNT)];

    await lanzateRefunds(s);

    const after = await prisma.cashShift.findUniqueOrThrow({ where: { id: s.shiftId } });
    expect(after.closingExpectedCash!.toNumber()).toBe(before.closingExpectedCash!.toNumber());
    expect(after.closedAt!.getTime()).toBe(before.closedAt!.getTime());
    const totalsAfter = await prisma.cashShiftMethodTotal.findMany({ where: { shiftId: s.shiftId }, orderBy: { method: 'asc' } });
    expect(totalsAfter.map((t) => [t.method, t.collected.toNumber(), t.refunded.toNumber()])).toEqual(totalsBefore.map((t) => [t.method, t.collected.toNumber(), t.refunded.toNumber()]));
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(1);
  });
});

describe('pago sin turno y reembolso que no está SUCCEEDED: no se escribe nada', () => {
  it('pago sin turno (link de pago, checkout o tienda sin cajas): reembolsos de webhook y de Lanzate sin ajuste ni aviso', async () => {
    await closeAllShifts();
    const viaWebhook = await createMpPayment(null);
    const viaLanzate = await createMpPayment(null);
    const chargeback = await createMpPayment(null);
    responses = [ok(AMOUNT)];

    await reports(viaWebhook, ++nextMpId);
    await lanzateRefunds(viaLanzate);
    await webhook(chargeback, { status: 'charged_back' });

    for (const s of [viaWebhook, viaLanzate, chargeback]) {
      expect((await refundsOf(s.orderId)).map((r) => [r.status, r.amount.toNumber()])).toEqual([['SUCCEEDED', AMOUNT]]);
      expect(await adjustmentsOfOrder(s.orderId)).toHaveLength(0);
      expect(lateAdjustmentNotices(s.orderId)).toEqual([]);
    }
  });

  it('reserva PENDING de Lanzate de un pago de turno cerrado (sin respuesta de MP): sin ajuste; el helper tampoco escribe sobre una fila PENDING ni FAILED', async () => {
    const s = await closedShiftScenario();
    responses = [{ result: { error: new TypeError('fetch failed') } }];

    expect(await rejectionOf(lanzateRefunds(s))).toBe(ORDER_ERROR_MESSAGES.MP_REFUND_UNCONFIRMED);

    const [pending] = await refundsOf(s.orderId);
    expect(pending.status).toBe('PENDING');
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(0);

    const direct = async (refundId: string) =>
      prisma.$transaction(async (tx) => {
        await lockOrderForUpdateData(tx, s.orderId);
        return recordMpReversalAdjustmentData(tx, refundId);
      });
    expect(await direct(pending.id)).toEqual({ wrote: false, shiftId: null });

    await prisma.orderRefund.update({ where: { id: pending.id }, data: { status: 'FAILED' } });
    expect(await direct(pending.id)).toEqual({ wrote: false, shiftId: null });
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(0);
    expect(lateAdjustmentNotices(s.orderId)).toEqual([]);
  });

  it('Mercado Pago rechaza el reembolso (error definitivo): la reserva queda FAILED y no se escribe nada', async () => {
    const s = await closedShiftScenario();
    responses = [{ result: { error: { status: 422, cause: [{ code: '9999', description: 'rejected' }] } } }];

    await rejectionOf(lanzateRefunds(s));

    expect((await refundsOf(s.orderId)).map((r) => r.status)).toEqual(['FAILED']);
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(0);
    expect(lateAdjustmentNotices(s.orderId)).toEqual([]);
  });
});

describe('idempotencia del helper y aviso del llamado que insertó', () => {
  it('llamar al helper dos veces sobre el mismo reembolso: una fila; solo la primera dice wrote=true (y es la que avisaría)', async () => {
    const s = await closedShiftScenario();
    const refund = await prisma.orderRefund.create({
      data: { orderId: s.orderId, orderPaymentId: s.paymentId, amount: new Prisma.Decimal(120), status: 'SUCCEEDED', processedAt: new Date(), mpRefundId: String(++nextMpId) },
    });
    const call = () =>
      prisma.$transaction(async (tx) => {
        await lockOrderForUpdateData(tx, s.orderId);
        return recordMpReversalAdjustmentData(tx, refund.id);
      });

    const first = await call();
    const second = await call();
    const third = await call();

    expect(first).toEqual({ wrote: true, shiftId: s.shiftId });
    expect(second).toEqual({ wrote: false, shiftId: null });
    expect(third).toEqual({ wrote: false, shiftId: null });
    const adjustments = await adjustmentsOfShift(s.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0]).toMatchObject({ kind: 'MP_REVERSAL', orderRefundId: refund.id, method: 'MERCADOPAGO' });
    expect(adjustments[0].amount.toNumber()).toBe(-120);
  });

  it('el índice único de order_refund_id: un segundo ajuste para el mismo reembolso no entra ni por SQL directo', async () => {
    const s = await closedShiftScenario();
    const refund = await prisma.orderRefund.create({
      data: { orderId: s.orderId, orderPaymentId: s.paymentId, amount: new Prisma.Decimal(50), status: 'SUCCEEDED', processedAt: new Date(), mpRefundId: String(++nextMpId) },
    });
    await prisma.cashShiftAdjustment.create({
      data: { shiftId: s.shiftId, groupId: 'g1', kind: 'MP_REVERSAL', method: 'MERCADOPAGO', amount: new Prisma.Decimal(-50), orderId: s.orderId, orderPaymentId: s.paymentId, orderRefundId: refund.id },
    });

    let code: string | undefined;
    try {
      await prisma.cashShiftAdjustment.create({
        data: { shiftId: s.shiftId, groupId: 'g2', kind: 'MP_REVERSAL', method: 'MERCADOPAGO', amount: new Prisma.Decimal(-50), orderId: s.orderId, orderPaymentId: s.paymentId, orderRefundId: refund.id },
      });
    } catch (error) {
      code = (error as { code?: string }).code;
    }

    expect(code).toBe('P2002');
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(1);
  });
});

describe('carreras reales', () => {
  it('helper vs cierre, determinista: el reembolso confirmado con el turno SHARE-bloqueado hace esperar al cierre, que lo cuenta; no hay ajuste', async () => {
    const s = await openShiftScenario();
    let closePromise!: Promise<string | null>;

    await prisma.$transaction(
      async (tx) => {
        await lockOrderForUpdateData(tx, s.orderId);
        const refund = await tx.orderRefund.create({
          data: { orderId: s.orderId, orderPaymentId: s.paymentId, amount: new Prisma.Decimal(AMOUNT), status: 'SUCCEEDED', processedAt: new Date(), mpRefundId: String(++nextMpId) },
        });
        // The shift is OPEN: the helper takes it SHARE and writes nothing
        const result = await recordMpReversalAdjustmentData(tx, refund.id);
        expect(result).toEqual({ wrote: false, shiftId: null });

        // IMPORTANT: do NOT await the close inside this transaction: it can only
        // finish once this one commits, and this one commits when the callback returns.
        closePromise = rejectionOf(closeShift(s.shiftId));
        await waitForShiftLockWaiter();
      },
      { timeout: 60000 },
    );

    expect(await closePromise).toBeNull();
    const totals = await prisma.cashShiftMethodTotal.findMany({ where: { shiftId: s.shiftId, method: 'MERCADOPAGO' } });
    expect(totals[0].refunded.toNumber()).toBe(AMOUNT);
    expect(await adjustmentsOfShift(s.shiftId)).toHaveLength(0);
  });

  it('webhook vs cierre del mismo turno, cinco rondas: nunca un error de Postgres, y el reembolso se cuenta exactamente una vez (en el cierre o en un ajuste)', async () => {
    for (let round = 0; round < 5; round++) {
      const s = await openShiftScenario();

      const [refundResult, closeResult] = await Promise.allSettled([reports(s, ++nextMpId), closeShift(s.shiftId)]);

      const outcome = {
        round,
        refund: refundResult.status === 'fulfilled' ? 'ok' : (refundResult.reason as Error).message,
        close: closeResult.status === 'fulfilled' ? 'ok' : (closeResult.reason as Error).message,
      };
      expect(outcome).toEqual({ round, refund: 'ok', close: 'ok' });

      const adjustments = await adjustmentsOfShift(s.shiftId);
      const totals = await prisma.cashShiftMethodTotal.findMany({ where: { shiftId: s.shiftId, method: 'MERCADOPAGO', mpVerified: true } });
      const countedByClose = totals[0].refunded.toNumber() === AMOUNT ? 1 : 0;
      expect({ round, counted: adjustments.length + countedByClose }).toEqual({ round, counted: 1 });
      if (adjustments.length === 1) {
        // The close came first without the refund: the adjustment carries it
        expect(adjustments[0].amount.toNumber()).toBe(-AMOUNT);
        expect(totals[0].refunded.toNumber()).toBe(0);
      }
      expect(lateAdjustmentNotices(s.orderId)).toHaveLength(adjustments.length);
    }
  });

  it('webhook vs Lanzate registrando el mismo reembolso en un turno cerrado, seis rondas: un solo ajuste por −300 y nunca un error que no sea "ya reembolsado"', async () => {
    const shiftScenario = await closedShiftScenario();

    for (let round = 0; round < 6; round++) {
      const s = await createMpPayment(shiftScenario.shiftId);
      const mpRefundId = ++nextMpId;
      responses = [ok(AMOUNT, mpRefundId)];

      const [lanzateResult, webhookResult] = await Promise.allSettled([lanzateRefunds(s), reports(s, mpRefundId)]);

      const lanzateOutcome = lanzateResult.status === 'fulfilled' ? 'ok' : (lanzateResult.reason as Error).message;
      expect({ round, lanzate: ['ok', ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED].includes(lanzateOutcome) }).toEqual({ round, lanzate: true });
      expect({ round, webhook: webhookResult.status }).toEqual({ round, webhook: 'fulfilled' });

      const refunds = await refundsOf(s.orderId);
      expect({ round, refunds: refunds.map((r) => [r.status, r.amount.toNumber()]) }).toEqual({ round, refunds: [['SUCCEEDED', AMOUNT]] });
      const adjustments = await adjustmentsOfOrder(s.orderId);
      expect({ round, adjustments: adjustments.length }).toEqual({ round, adjustments: 1 });
      expect(adjustments[0]).toMatchObject({ kind: 'MP_REVERSAL', shiftId: shiftScenario.shiftId, orderRefundId: refunds[0].id });
      expect(adjustments[0].amount.toNumber()).toBe(-AMOUNT);
      expect({ round, notices: lateAdjustmentNotices(s.orderId).length }).toEqual({ round, notices: 1 });
    }
  });
});
