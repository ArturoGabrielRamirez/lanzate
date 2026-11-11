/**
 * Abrir turno — contra la base de pruebas (spec §4.3, §3.4; tasks.md etapa 3)
 *
 * Cada caso llama a `openCashShiftService` directamente (mismo patrón que
 * `__tests__/features/sales/later-payments.dbtest.ts`): `requireAuth` y
 * `requireStoreAccessForAction` necesitan el contexto de una request de Next
 * y no se ejercitan acá — esa parte ya la prueba el revisor con tsc/eslint y
 * la prueba manual.
 *
 * La tienda principal usa el id fijo de `CASH_REGISTERS_PREVIEW_STORE_IDS[0]`
 * (spec §4.18): la bandera es una lista hardcodeada de un solo id de
 * producción, y en esta base de pruebas, aislada de la real, ese mismo id no
 * choca con nada — así `getStoreCashSettingsData` no fuerza `DISABLED` y se
 * puede probar `OPTIONAL`. La tienda "fuera de la bandera" usa un id
 * cualquiera, a propósito, para probar lo contrario.
 */

import { AccountType, CashMovementCategory, CashMovementType } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { openCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'cash-shift-owner@test.com';
const PREVIEW_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

const EMPLOYEE_EMAILS = {
  t1a: 'cash-shift-emp-t1a@test.com',
  t1b: 'cash-shift-emp-t1b@test.com',
  t2: 'cash-shift-emp-t2@test.com',
  t4: 'cash-shift-emp-t4@test.com',
  t5: 'cash-shift-emp-t5@test.com',
  t7: 'cash-shift-emp-t7@test.com',
  t8a: 'cash-shift-emp-t8a@test.com',
  t8b: 'cash-shift-emp-t8b@test.com',
} as const;

type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

let ownerId: string;
let branchId: string;
let storeOutsideId: string;
let branchOutsideId: string;
let store2Id: string;
let branch2Id: string;
const employeeIds: Record<EmployeeKey, string> = {} as Record<EmployeeKey, string>;

async function cleanup() {
  const allEmails = [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)];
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

/** Awaits a call and returns its error message, or null. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

/** Awaits a call and returns the raw rejection, or null (for errors that are not a plain business-rule Error). */
async function rawRejectionOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

async function createRegister(name: string, branch = branchId, store = PREVIEW_STORE_ID) {
  return prisma.cashRegister.create({ data: { storeId: store, branchId: branch, name } });
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cashshiftowner', supabaseId: 'cash-shift-owner' } });
  ownerId = owner.id;
  // ENTERPRISE (limit 20 per branch): several tests create their own register
  // on the SAME main branch, and PRO's limit of 5 gets exceeded well before
  // "caja bloqueada por plan" (T7) runs its own, deliberate FREE check.
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  const store = await prisma.store.create({
    data: { id: PREVIEW_STORE_ID, name: 'Cash Shift Store', subdomain: 'cash-shift-test-store', ownerId },
  });
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });
  branchId = branch.id;
  await prisma.storeCashSettings.create({ data: { storeId: store.id, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });

  const storeOutside = await prisma.store.create({
    data: { name: 'Cash Shift Outside Flag Store', subdomain: 'cash-shift-outside-flag-store', ownerId },
  });
  storeOutsideId = storeOutside.id;
  const branchOutside = await prisma.branch.create({ data: { name: 'Main', storeId: storeOutside.id, isMain: true } });
  branchOutsideId = branchOutside.id;
  // Even with the row saying OPTIONAL, the store is outside CASH_REGISTERS_PREVIEW_STORE_IDS: the effective mode must stay DISABLED.
  await prisma.storeCashSettings.create({ data: { storeId: storeOutside.id, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });

  const store2 = await prisma.store.create({ data: { name: 'Cash Shift Second Store', subdomain: 'cash-shift-second-store', ownerId } });
  store2Id = store2.id;
  const branch2 = await prisma.branch.create({ data: { name: 'Main', storeId: store2.id, isMain: true } });
  branch2Id = branch2.id;

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({
      data: { email: EMPLOYEE_EMAILS[key], username: `cashshift${key}`, supabaseId: `cash-shift-${key}` },
    });
    employeeIds[key] = user.id;
  }

  await prisma.storeEmployee.createMany({
    data: [
      { storeId: store.id, userId: employeeIds.t1a, role: 'EMPLOYEE' },
      { storeId: store.id, userId: employeeIds.t1b, role: 'EMPLOYEE' },
      { storeId: store.id, userId: employeeIds.t2, role: 'EMPLOYEE' },
      { storeId: store.id, userId: employeeIds.t4, role: 'EMPLOYEE' },
      { storeId: store.id, userId: employeeIds.t5, role: 'EMPLOYEE' },
      { storeId: store.id, userId: employeeIds.t7, role: 'EMPLOYEE' },
      { storeId: store.id, userId: employeeIds.t8a, role: 'EMPLOYEE', can_operate_cash_register: false },
      { storeId: store.id, userId: employeeIds.t8b, role: 'EMPLOYEE', is_active: false },
    ],
  });
});

afterAll(async () => {
  await cleanup();
});

describe('caja ocupada (CASH_REGISTER_IN_USE)', () => {
  it('rechaza abrir un turno en una caja que ya tiene uno abierto', async () => {
    const register = await createRegister('T1 Caja ocupada');

    await openCashShiftService(
      { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 },
      { userId: employeeIds.t1a, isOwner: false },
    );

    const error = await rejectionOf(
      openCashShiftService(
        { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 },
        { userId: employeeIds.t1b, isOwner: false },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_IN_USE);
  });
});

describe('una persona, un turno abierto por tienda (índice parcial, §3.4, Q4)', () => {
  it('rechaza una segunda caja de la MISMA tienda con CASH_SHIFT_ALREADY_OPEN (P2002 traducido por actionWrapper), pero permite abrir en OTRA tienda', async () => {
    const registerA = await createRegister('T2 Caja A');
    const registerB = await createRegister('T2 Caja B');

    await openCashShiftService(
      { storeId: PREVIEW_STORE_ID, branchId, registerId: registerA.id, countedCash: 0 },
      { userId: employeeIds.t2, isOwner: false },
    );

    // Nothing pre-checks this before the insert (spec §4.3): the partial
    // unique index `cash_shifts_one_open_per_user_idx` is what rejects it,
    // and `actionWrapper` is what turns the raw P2002 into a clear message.
    // `actionWrapper` only normalizes the CATCH branch — the action itself
    // must already answer a `ServerResponse`, so the success path is wrapped
    // by hand with `formatSuccess`.
    const sameStoreResult = await actionWrapper(async () =>
      formatSuccess(
        'ok',
        await openCashShiftService(
          { storeId: PREVIEW_STORE_ID, branchId, registerId: registerB.id, countedCash: 0 },
          { userId: employeeIds.t2, isOwner: false },
        ),
      ),
    );
    expect(sameStoreResult.hasError).toBe(true);
    expect(sameStoreResult.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_ALREADY_OPEN);

    // The index key is (store_id, opened_by_user_id): a different store never conflicts.
    const registerOtherStore = await prisma.cashRegister.create({ data: { storeId: store2Id, branchId: branch2Id, name: 'T2 Otra tienda' } });
    const shiftAtOtherStore = await prisma.cashShift.create({
      data: {
        storeId: store2Id,
        branchId: branch2Id,
        registerId: registerOtherStore.id,
        openedByUserId: employeeIds.t2,
        openingExpectedCash: 0,
        openingCountedCash: 0,
      },
    });
    expect(shiftAtOtherStore.status).toBe('OPEN');
  });
});

describe('diferencia de apertura sin motivo (CASH_SHIFT_OPENING_REASON_REQUIRED)', () => {
  it('rechaza si lo contado no coincide con lo esperado y no hay motivo', async () => {
    const register = await createRegister('T4 Caja diferencia sin motivo');

    const error = await rejectionOf(
      openCashShiftService(
        { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 50 },
        { userId: employeeIds.t4, isOwner: false },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.OPENING_REASON_REQUIRED);
  });

  it('con motivo, abre igual y guarda la diferencia', async () => {
    const register = await createRegister('T4 Caja diferencia con motivo');

    const result = await openCashShiftService(
      { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 50, differenceReason: 'Vuelto inicial' },
      { userId: employeeIds.t4, isOwner: false },
    );

    expect(result.openingDifference).toBe(50);
  });
});

describe('modo "Sin cajas" (CASH_REGISTERS_DISABLED, leído adentro de la transacción)', () => {
  it('con los ajustes de la tienda en DISABLED, rechaza', async () => {
    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { mode: 'DISABLED' } });

    const register = await createRegister('T5 Caja sin cajas');
    const error = await rejectionOf(
      openCashShiftService(
        { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 },
        { userId: employeeIds.t5, isOwner: false },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);

    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { mode: 'OPTIONAL' } });
  });
});

describe('tienda fuera de la bandera (spec §4.18)', () => {
  it('rechaza con CASH_REGISTERS_DISABLED aunque los ajustes guardados digan OPTIONAL', async () => {
    const register = await prisma.cashRegister.create({ data: { storeId: storeOutsideId, branchId: branchOutsideId, name: 'T6 Caja' } });

    const error = await rejectionOf(
      openCashShiftService(
        { storeId: storeOutsideId, branchId: branchOutsideId, registerId: register.id, countedCash: 0 },
        { userId: ownerId, isOwner: true },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);
  });
});

describe('caja bloqueada por plan (spec §4.2, blockedRegistersByPlan)', () => {
  it('con la cuenta en FREE (límite 1 por sucursal), la segunda caja activa de la sucursal no se puede abrir', async () => {
    const branchPlan = await prisma.branch.create({ data: { name: 'T7 Branch', storeId: PREVIEW_STORE_ID, isMain: false } });
    const registerFirst = await prisma.cashRegister.create({
      data: { storeId: PREVIEW_STORE_ID, branchId: branchPlan.id, name: 'T7 Caja 1', createdAt: new Date('2026-01-01T00:00:00Z') },
    });
    const registerSecond = await prisma.cashRegister.create({
      data: { storeId: PREVIEW_STORE_ID, branchId: branchPlan.id, name: 'T7 Caja 2', createdAt: new Date('2026-01-02T00:00:00Z') },
    });
    void registerFirst;

    await prisma.subscription.update({ where: { userId: ownerId }, data: { accountType: AccountType.FREE } });

    const error = await rejectionOf(
      openCashShiftService(
        { storeId: PREVIEW_STORE_ID, branchId: branchPlan.id, registerId: registerSecond.id, countedCash: 0 },
        { userId: employeeIds.t7, isOwner: false },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    await prisma.subscription.update({ where: { userId: ownerId }, data: { accountType: AccountType.ENTERPRISE } });
  });
});

describe('empleado sin "Operar caja" o dado de baja (CASH_REGISTERS_FORBIDDEN, hallazgo 6)', () => {
  it('sin "Operar caja": rechaza', async () => {
    const register = await createRegister('T8a Caja');

    const error = await rejectionOf(
      openCashShiftService(
        { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 },
        { userId: employeeIds.t8a, isOwner: false },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
  });

  it('dado de baja (is_active = false): rechaza', async () => {
    const register = await createRegister('T8b Caja');

    const error = await rejectionOf(
      openCashShiftService(
        { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 },
        { userId: employeeIds.t8b, isOwner: false },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
  });
});

describe('CHECK de cash_movements (migración 20261111003049_add_cash_registers, spec §3.4)', () => {
  it('rechaza un monto ≤ 0 (cash_movements_amount_positive)', async () => {
    const register = await createRegister('T9 Caja montos');
    const shift = await openCashShiftService(
      { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 },
      { userId: ownerId, isOwner: true },
    );

    const error = await rawRejectionOf(
      prisma.cashMovement.create({
        data: {
          storeId: PREVIEW_STORE_ID,
          registerId: register.id,
          shiftId: shift.shiftId,
          type: CashMovementType.EXPENSE,
          category: CashMovementCategory.STORE_EXPENSE,
          amount: 0,
          reason: 'monto inválido',
          createdByUserId: ownerId,
        },
      }),
    );

    expect(error).not.toBeNull();
    expect(String(error)).toContain('cash_movements_amount_positive');

    const createdRows = await prisma.cashMovement.count({ where: { registerId: register.id } });
    expect(createdRows).toBe(0);
  });

  it('rechaza un movimiento sin turno con una categoría que no es retiro ni aporte (cash_movements_shift_or_between_shifts)', async () => {
    const register = await createRegister('T10 Caja sin turno, categoría inválida');

    const error = await rawRejectionOf(
      prisma.cashMovement.create({
        data: {
          storeId: PREVIEW_STORE_ID,
          registerId: register.id,
          shiftId: null,
          type: CashMovementType.EXPENSE,
          category: CashMovementCategory.STORE_EXPENSE,
          amount: 100,
          reason: 'sin turno, categoría inválida',
          createdByUserId: ownerId,
        },
      }),
    );

    expect(error).not.toBeNull();
    expect(String(error)).toContain('cash_movements_shift_or_between_shifts');

    const createdRows = await prisma.cashMovement.count({ where: { registerId: register.id } });
    expect(createdRows).toBe(0);
  });

  it('permite un movimiento sin turno cuando la categoría es OWNER_WITHDRAWAL ("Retirar efectivo", control positivo)', async () => {
    const register = await createRegister('T10b Caja retiro libre');

    const movement = await prisma.cashMovement.create({
      data: {
        storeId: PREVIEW_STORE_ID,
        registerId: register.id,
        shiftId: null,
        type: CashMovementType.EXPENSE,
        category: CashMovementCategory.OWNER_WITHDRAWAL,
        amount: 100,
        reason: 'retiro sin turno',
        createdByUserId: ownerId,
      },
    });

    expect(movement.shiftId).toBeNull();
  });
});
