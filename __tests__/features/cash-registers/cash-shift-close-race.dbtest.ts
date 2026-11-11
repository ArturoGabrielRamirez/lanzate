/**
 * Cerrar turno al mismo tiempo que un cobro o un movimiento — DB tests (spec
 * §4.0 "La regla de orden", §4.5, §4.7; tasks.md etapa 4)
 *
 * - Deterministic order: un helper mantiene el turno `FOR SHARE` (lo que
 *   tomaría un cobro en curso — la integración real con las ventas es la
 *   etapa 7, acá se simula el lock directamente); el cierre debe quedar
 *   esperando ese lock (`NO KEY UPDATE` choca con `SHARE`). Mientras el
 *   helper sigue sosteniendo el lock, "termina" el cobro (inserta el
 *   `OrderPayment`) y confirma — y el cierre, que recién ahí puede avanzar,
 *   lo cuenta en el esperado.
 * - Race: un movimiento y un cierre del mismo turno al mismo tiempo, diez
 *   rondas. Nunca hay *deadlock* (40P01): el movimiento solo toma
 *   tienda → turno `SHARE`; el cierre toma tienda → caja `NO KEY UPDATE` →
 *   turno `NO KEY UPDATE` — nunca se cruzan en un ciclo. Exactamente uno de
 *   los dos "gana" el lock del turno primero; el otro lo ve ya resuelto
 *   (`CASH_SHIFT_NOT_OPEN` si perdió, o simplemente se cuenta si ganó), nunca
 *   un error de Postgres.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db`
 * (agent-os/test-database.md). Mismo patrón que
 * `__tests__/features/product-expiry/batch-approval-sale-locks.dbtest.ts`.
 */

import { AccountType, CashMovementCategory, CashMovementType, Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { closeCashShiftService } from '@/features/cash-registers/services/close-cash-shift.service';
import { createCashMovementService } from '@/features/cash-registers/services/create-cash-movement.service';
import { openCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import type { CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(120000);

const OWNER_EMAIL = 'cash-shift-close-race-owner@test.com';
const PREVIEW_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

const EMPLOYEE_EMAILS = {
  cashier: 'cash-shift-close-race-cashier@test.com',
  supervisor: 'cash-shift-close-race-supervisor@test.com',
} as const;

type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

let branchId: string;
const employeeIds: Record<EmployeeKey, string> = {} as Record<EmployeeKey, string>;
let saleNumberCounter = 1;

async function cleanup() {
  const allEmails = [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)];
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } };
  await prisma.orderRefund.deleteMany({ where });
  await prisma.orderPayment.deleteMany({ where });
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashMovement.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashShift.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashRegister.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.storeCashSettings.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.storeEmployee.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: allEmails } } });
}

function cashierActor(userId: string): CashShiftActor {
  return { userId, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
}
function supervisorActor(userId: string): CashShiftActor {
  return { userId, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: true };
}

async function createRegister(name: string) {
  return prisma.cashRegister.create({ data: { storeId: PREVIEW_STORE_ID, branchId, name } });
}

async function openShift(registerId: string, userId: string) {
  return openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId, countedCash: 0 }, { userId, isOwner: false });
}

async function createOrder() {
  const order = await prisma.order.create({
    data: { storeId: PREVIEW_STORE_ID, branchId, channel: 'POS', saleNumber: saleNumberCounter++, subtotal: 0, total: 0 },
  });
  return order.id;
}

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

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cashshiftcloseraceowner', supabaseId: 'cash-shift-close-race-owner' } });
  await prisma.subscription.create({ data: { userId: owner.id, accountType: AccountType.ENTERPRISE } });

  const store = await prisma.store.create({
    data: { id: PREVIEW_STORE_ID, name: 'Cash Shift Close Race Store', subdomain: 'cash-shift-close-race-test-store', ownerId: owner.id },
  });
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });
  branchId = branch.id;
  await prisma.storeCashSettings.create({ data: { storeId: store.id, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({ data: { email: EMPLOYEE_EMAILS[key], username: `cashshiftcloserace${key}`, supabaseId: `cash-shift-close-race-${key}` } });
    employeeIds[key] = user.id;
  }

  await prisma.storeEmployee.createMany({
    data: [
      { storeId: store.id, userId: employeeIds.cashier, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      {
        storeId: store.id,
        userId: employeeIds.supervisor,
        role: 'EMPLOYEE',
        can_operate_cash_register: true,
        can_record_cash_movements: true,
        can_supervise_cash_registers: true,
      },
    ],
  });
});

afterAll(async () => {
  await cleanup();
});

describe('un cobro con el turno en SHARE hace esperar al cierre, que lo cuenta', () => {
  it('el cierre queda bloqueado en el turno hasta que el "cobro" confirma, y después lo suma al esperado', async () => {
    const register = await createRegister('R1 Caja cobro vs cierre');
    const shift = await openShift(register.id, employeeIds.cashier);
    const orderId = await createOrder();

    let closePromise!: Promise<{ error: string | null; expected?: number }>;

    await prisma.$transaction(
      async (helper) => {
        // Simulates a collection in flight, holding the shift the same way a
        // payment path would (spec §4.0: `shift SHARE` before writing payments).
        await helper.$queryRaw(Prisma.sql`SELECT id FROM cash_shifts WHERE id = ${shift.shiftId} FOR SHARE`);

        // IMPORTANT: do NOT await this inside the helper transaction — the
        // close can only finish once the helper COMMITS (releasing the SHARE
        // lock), and the helper can only commit once its callback RETURNS.
        // Awaiting it here would deadlock the TEST itself, not Postgres.
        closePromise = closeCashShiftService(
          { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 500, withdrawal: 0 },
          supervisorActor(employeeIds.supervisor),
        ).then(
          (result) => ({ error: null, expected: result.closingExpectedCash }),
          (error) => ({ error: (error as Error).message }),
        );

        await waitForShiftLockWaiter();

        // Still holding the SHARE lock: "completes" the collection — the close
        // hasn't read the money lines yet (it is still waiting on this lock).
        await helper.orderPayment.create({
          data: { orderId, method: 'CASH', status: 'CAPTURED', amount: 500, cashShiftId: shift.shiftId, paidAt: new Date() },
        });
      },
      { timeout: 30000, maxWait: 10000 },
    );

    const closeOutcome = await closePromise;
    expect(closeOutcome?.error).toBeNull();
    expect(closeOutcome?.expected).toBe(500); // counted the payment committed while the close was still waiting
  });
});

describe('un movimiento y un cierre del mismo turno a la vez terminan sin deadlock', () => {
  it('diez rondas: nunca un error de Postgres (40P01), y el movimiento o se cuenta o queda rechazado por CASH_SHIFT_NOT_OPEN', async () => {
    for (let round = 0; round < 10; round++) {
      const register = await createRegister(`R2 Ronda ${round}`);
      const shift = await openShift(register.id, employeeIds.cashier);

      const [movementResult, closeResult] = await Promise.allSettled([
        createCashMovementService(
          { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, type: CashMovementType.EXPENSE, category: CashMovementCategory.OTHER_EXPENSE, amount: 20, reason: `Carrera ${round}` },
          cashierActor(employeeIds.cashier),
        ),
        closeCashShiftService(
          { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 0, differenceReason: 'carrera de prueba', withdrawal: 0 },
          supervisorActor(employeeIds.supervisor),
        ),
      ]);

      const movementOutcome = movementResult.status === 'fulfilled' ? 'ok' : (movementResult.reason as Error).message;
      const closeOutcome = closeResult.status === 'fulfilled' ? 'ok' : (closeResult.reason as Error).message;

      // No deadlock (40P01) nor lock-timeout on either side — the close always
      // succeeds (a `differenceReason` is always given, so a difference caused
      // by the movement landing first never blocks it either); the movement
      // either lands (it won the shift lock first) or is cleanly rejected with
      // CASH_SHIFT_NOT_OPEN (the close won it first) — never a Postgres error.
      expect({ round, closeOutcome }).toEqual({ round, closeOutcome: 'ok' });
      expect([round, true]).toEqual([round, movementOutcome === 'ok' || movementOutcome === CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN]);

      const movementRows = await prisma.cashMovement.count({ where: { shiftId: shift.shiftId, reason: `Carrera ${round}` } });
      expect(movementRows).toBe(movementOutcome === 'ok' ? 1 : 0);
    }
  });
});
