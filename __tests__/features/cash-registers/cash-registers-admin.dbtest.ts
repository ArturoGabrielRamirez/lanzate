/**
 * Ajustes de la tienda, cajas (crear/renombrar/archivar) y retirar/aportar
 * efectivo con la caja libre — contra la base de pruebas (spec §4.1, §4.2,
 * §4.17; tasks.md etapa 5)
 *
 * Cada caso llama al servicio directamente (mismo patrón que
 * `__tests__/features/cash-registers/open-cash-shift.dbtest.ts`):
 * `requireAuth` y `requireStoreAccessForAction` necesitan el contexto de una
 * request de Next y no se ejercitan acá — esa parte ya la prueba el revisor
 * con tsc/eslint, y la prueba manual. Por el mismo motivo, los permisos
 * (`can_manage_branches`, `can_supervise_cash_registers`) no se prueban en
 * este archivo: viven en la acción, no en el servicio.
 *
 * La tienda principal usa el id fijo de `CASH_REGISTERS_PREVIEW_STORE_IDS[0]`
 * (spec §4.18): la bandera es una lista hardcodeada de un solo id de
 * producción, y en esta base de pruebas, aislada de la real, ese mismo id no
 * choca con nada. El primer test del archivo (dos guardados de ajustes a la
 * vez) corre ANTES de que exista ninguna fila de `StoreCashSettings` para esa
 * tienda — a propósito, porque ese es justo el escenario que el bloqueo de la
 * tienda tiene que resolver sin `P2002` (spec §4.1, hallazgo 18). Todo lo que
 * sigue después ya encuentra el modo en `OPTIONAL`.
 */

import { AccountType, CashRegisterMode } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { archiveCashRegisterService } from '@/features/cash-registers/services/archive-cash-register.service';
import { contributeRegisterCashService } from '@/features/cash-registers/services/contribute-register-cash.service';
import { createCashRegisterService } from '@/features/cash-registers/services/create-cash-register.service';
import { openCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import { renameCashRegisterService } from '@/features/cash-registers/services/rename-cash-register.service';
import { updateStoreCashSettingsService } from '@/features/cash-registers/services/update-store-cash-settings.service';
import { withdrawRegisterCashService } from '@/features/cash-registers/services/withdraw-register-cash.service';
import { prisma } from '@/lib/prisma';
import esMessages from '@/messages/es.json';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'cash-admin-owner@test.com';
const PREVIEW_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

let ownerId: string;
let storeOutsideId: string;

async function cleanup() {
  await prisma.cashSupplierPayment.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashMovement.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashShift.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashRegister.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.storeCashSettings.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } });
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

async function createBranch(name: string) {
  const branch = await prisma.branch.create({ data: { name, storeId: PREVIEW_STORE_ID, isMain: false } });
  return branch.id;
}

/**
 * Closes a shift by hand, bypassing closeCashShiftService: every test in this
 * file opens its own shift with the SAME owner at the SAME store to exercise
 * "caja en uso", and `cash_shifts_one_open_per_user_idx` (spec §3.4, Q4) only
 * allows one OPEN shift per person per store — the next test's shift would
 * otherwise collide. What the close writes besides `status` doesn't matter
 * here: no test reads this shift again.
 */
async function closeShiftDirectly(shiftId: string) {
  await prisma.cashShift.update({ where: { id: shiftId }, data: { status: 'CLOSED', closedAt: new Date() } });
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cashadminowner', supabaseId: 'cash-admin-owner' } });
  ownerId = owner.id;
  // ENTERPRISE (limit 20 per branch) by default: individual tests switch to
  // FREE for the plan-limit scenarios and switch back right after.
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  const store = await prisma.store.create({
    data: { id: PREVIEW_STORE_ID, name: 'Cash Admin Store', subdomain: 'cash-admin-test-store', ownerId },
  });
  // No StoreCashSettings row yet (spec §4.18, R1: a real store starts without one) —
  // the first test below needs exactly this.
  await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });

  const storeOutside = await prisma.store.create({
    data: { name: 'Cash Admin Outside Flag Store', subdomain: 'cash-admin-outside-flag-store', ownerId },
  });
  storeOutsideId = storeOutside.id;
  await prisma.branch.create({ data: { name: 'Main', storeId: storeOutside.id, isMain: true } });
});

afterAll(async () => {
  await cleanup();
});

describe('ajustes: dos primeros guardados a la vez, sin fila previa (spec §4.1, hallazgo 18)', () => {
  it('ninguno termina en P2002 — queda una sola fila, en OPTIONAL', async () => {
    const results = await Promise.allSettled([
      updateStoreCashSettingsService(
        { storeId: PREVIEW_STORE_ID, mode: CashRegisterMode.OPTIONAL, closeTolerance: 100, blindClose: true, largeExpenseThreshold: null },
        { userId: ownerId },
      ),
      updateStoreCashSettingsService(
        { storeId: PREVIEW_STORE_ID, mode: CashRegisterMode.OPTIONAL, closeTolerance: 200, blindClose: false, largeExpenseThreshold: null },
        { userId: ownerId },
      ),
    ]);

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);

    const rows = await prisma.storeCashSettings.findMany({ where: { storeId: PREVIEW_STORE_ID } });
    expect(rows).toHaveLength(1);
    expect(rows[0].mode).toBe('OPTIONAL');
  });
});

describe('crear con límite (spec §4.2, FREE: la segunda caja de la sucursal es rechazada)', () => {
  it('la primera caja se crea; la segunda, con la cuenta en FREE, se rechaza', async () => {
    const branchId = await createBranch('T1 Branch');
    await prisma.subscription.update({ where: { userId: ownerId }, data: { accountType: AccountType.FREE } });

    const first = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T1 Caja A' }, { userId: ownerId });
    expect(first.name).toBe('T1 Caja A');

    const error = await rejectionOf(createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T1 Caja B' }, { userId: ownerId }));
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_LIMIT_REACHED_FREE);

    await prisma.subscription.update({ where: { userId: ownerId }, data: { accountType: AccountType.ENTERPRISE } });
  });
});

describe('nombre repetido entre las cajas activas de una sucursal (spec §4.2, §3.4)', () => {
  it('crear con el mismo nombre (normalizado: trim + sin distinguir mayúsculas) que una caja activa se rechaza', async () => {
    const branchId = await createBranch('T2 Branch');
    await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T2 Caja Igual' }, { userId: ownerId });

    const error = await rejectionOf(
      createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: '  t2 caja igual  ' }, { userId: ownerId }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_NAME_TAKEN);
  });

  it('renombrar a un nombre que ya usa otra caja activa de la misma sucursal también se rechaza', async () => {
    const branchId = await createBranch('T2b Branch');
    await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T2b Caja Uno' }, { userId: ownerId });
    const other = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T2b Caja Dos' }, { userId: ownerId });

    const error = await rejectionOf(
      renameCashRegisterService({ registerId: other.id, storeId: PREVIEW_STORE_ID, branchId, name: 'T2b Caja Uno' }, { userId: ownerId }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_NAME_TAKEN);
  });
});

describe('archivar: efectivo pendiente (spec §4.2 S7 — el mensaje nombra "Retirar efectivo")', () => {
  it('rechaza con REGISTER_HAS_CASH cuando lastClosedCash > 0', async () => {
    const branchId = await createBranch('T3a Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T3a Caja' }, { userId: ownerId });
    await prisma.cashRegister.update({ where: { id: register.id }, data: { lastClosedCash: 100 } });

    const error = await rejectionOf(archiveCashRegisterService({ registerId: register.id, storeId: PREVIEW_STORE_ID, branchId }, { userId: ownerId }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_CASH);
    expect(esMessages.errors.cashRegisters.registerHasCash).toContain('Retirar efectivo');
  });
});

describe('archivar: pagos pendientes a proveedor (spec §4.2 S7)', () => {
  it('rechaza con REGISTER_HAS_SUPPLIER_PAYMENTS cuando hay un CashSupplierPayment PENDING', async () => {
    const branchId = await createBranch('T3b Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T3b Caja' }, { userId: ownerId });
    await prisma.cashSupplierPayment.create({
      data: { storeId: PREVIEW_STORE_ID, registerId: register.id, supplierName: 'Proveedor T3b', assignedAmount: 50, createdByUserId: ownerId },
    });

    const error = await rejectionOf(archiveCashRegisterService({ registerId: register.id, storeId: PREVIEW_STORE_ID, branchId }, { userId: ownerId }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_SUPPLIER_PAYMENTS);
  });
});

describe('archivar: turno abierto (spec §4.2 S7)', () => {
  it('rechaza con REGISTER_HAS_OPEN_SHIFT cuando la caja tiene un turno OPEN', async () => {
    const branchId = await createBranch('T3c Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T3c Caja' }, { userId: ownerId });
    const shift = await openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 }, { userId: ownerId, isOwner: true });

    const error = await rejectionOf(archiveCashRegisterService({ registerId: register.id, storeId: PREVIEW_STORE_ID, branchId }, { userId: ownerId }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_OPEN_SHIFT);
    await closeShiftDirectly(shift.shiftId);
  });
});

describe('archivar: última caja activa de la sucursal (spec §4.2, T21)', () => {
  it('rechaza con REGISTER_LAST si es la única caja activa', async () => {
    const branchId = await createBranch('T3d Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T3d Caja' }, { userId: ownerId });

    const error = await rejectionOf(archiveCashRegisterService({ registerId: register.id, storeId: PREVIEW_STORE_ID, branchId }, { userId: ownerId }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_LAST);
  });
});

describe('retirar efectivo: caja en uso (spec §4.17 — mensaje específico de retirar)', () => {
  it('rechaza con WITHDRAWAL_REGISTER_IN_USE cuando la caja tiene un turno abierto', async () => {
    const branchId = await createBranch('T4a Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T4a Caja' }, { userId: ownerId });
    const shift = await openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 }, { userId: ownerId, isOwner: true });

    const error = await rejectionOf(withdrawRegisterCashService({ registerId: register.id, storeId: PREVIEW_STORE_ID, amount: 10, reason: 'Retiro de prueba' }, { userId: ownerId }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_REGISTER_IN_USE);
    expect(esMessages.errors.cashRegisters.withdrawalRegisterInUse).toContain('Cerrá el turno');
    await closeShiftDirectly(shift.shiftId);
  });
});

describe('retirar efectivo: más que lo que hay (spec §4.17)', () => {
  it('rechaza con WITHDRAWAL_EXCEEDS_AVAILABLE_CASH cuando amount > lastClosedCash', async () => {
    const branchId = await createBranch('T4b Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T4b Caja' }, { userId: ownerId });
    await prisma.cashRegister.update({ where: { id: register.id }, data: { lastClosedCash: 50 } });

    const error = await rejectionOf(withdrawRegisterCashService({ registerId: register.id, storeId: PREVIEW_STORE_ID, amount: 100, reason: 'Retiro de prueba' }, { userId: ownerId }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_AVAILABLE_CASH);
  });
});

describe('retirar efectivo: funciona con la tienda en "Sin cajas" (spec §4.17 — no exige el modo)', () => {
  it('permite retirar y deja lastClosedCash bajo, con el movimiento sin turno', async () => {
    const branchId = await createBranch('T4c Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T4c Caja' }, { userId: ownerId });
    await prisma.cashRegister.update({ where: { id: register.id }, data: { lastClosedCash: 300 } });
    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { mode: 'DISABLED' } });

    const result = await withdrawRegisterCashService(
      { registerId: register.id, storeId: PREVIEW_STORE_ID, amount: 120, reason: 'Retiro con tienda en Sin cajas' },
      { userId: ownerId },
    );

    expect(result.lastClosedCash).toBe(180);
    const movement = await prisma.cashMovement.findUnique({ where: { id: result.movementId } });
    expect(movement?.shiftId).toBeNull();
    expect(movement?.category).toBe('OWNER_WITHDRAWAL');

    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { mode: 'OPTIONAL' } });
  });
});

describe('aportar efectivo: caja en uso (spec §4.17 — mensaje específico de aportar)', () => {
  it('rechaza con CONTRIBUTION_REGISTER_IN_USE cuando la caja tiene un turno abierto', async () => {
    const branchId = await createBranch('T5a Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T5a Caja' }, { userId: ownerId });
    const shift = await openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 }, { userId: ownerId, isOwner: true });

    const error = await rejectionOf(
      contributeRegisterCashService({ registerId: register.id, storeId: PREVIEW_STORE_ID, branchId, amount: 10, reason: 'Aporte de prueba' }, { userId: ownerId }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.CONTRIBUTION_REGISTER_IN_USE);
    expect(esMessages.errors.cashRegisters.contributionRegisterInUse).toContain('turno abierto');
    await closeShiftDirectly(shift.shiftId);
  });
});

describe('aportar efectivo: caja bloqueada por plan (spec §4.2 blockedRegistersByPlan)', () => {
  it('rechaza con REGISTER_UNAVAILABLE cuando el límite de FREE bloquea la caja más nueva', async () => {
    const branchId = await createBranch('T5b Branch');
    await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T5b Caja vieja' }, { userId: ownerId });
    const registerNew = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T5b Caja nueva' }, { userId: ownerId });

    await prisma.subscription.update({ where: { userId: ownerId }, data: { accountType: AccountType.FREE } });

    const error = await rejectionOf(
      contributeRegisterCashService({ registerId: registerNew.id, storeId: PREVIEW_STORE_ID, branchId, amount: 10, reason: 'Aporte de prueba' }, { userId: ownerId }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    await prisma.subscription.update({ where: { userId: ownerId }, data: { accountType: AccountType.ENTERPRISE } });
  });
});

describe('aportar efectivo: tienda en "Sin cajas" (spec §4.17 — exige el modo, a diferencia de retirar)', () => {
  it('rechaza con DISABLED', async () => {
    const branchId = await createBranch('T5c Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T5c Caja' }, { userId: ownerId });
    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { mode: 'DISABLED' } });

    const error = await rejectionOf(
      contributeRegisterCashService({ registerId: register.id, storeId: PREVIEW_STORE_ID, branchId, amount: 10, reason: 'Aporte de prueba' }, { userId: ownerId }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);

    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { mode: 'OPTIONAL' } });
  });
});

describe('aportar efectivo: camino feliz (spec §4.17)', () => {
  it('deja lastClosedCash alto, con el movimiento INCOME/OWNER_CONTRIBUTION sin turno', async () => {
    const branchId = await createBranch('T5d Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T5d Caja' }, { userId: ownerId });

    const result = await contributeRegisterCashService(
      { registerId: register.id, storeId: PREVIEW_STORE_ID, branchId, amount: 200, reason: 'Aporte de prueba' },
      { userId: ownerId },
    );

    expect(result.lastClosedCash).toBe(200);
    const movement = await prisma.cashMovement.findUnique({ where: { id: result.movementId } });
    expect(movement?.shiftId).toBeNull();
    expect(movement?.category).toBe('OWNER_CONTRIBUTION');
    expect(movement?.type).toBe('INCOME');
  });
});

describe('ajustes: pasar a "Sin cajas" con un turno OPEN en la tienda (spec §4.1, S6)', () => {
  it('rechaza con SETTINGS_OPEN_SHIFTS', async () => {
    const branchId = await createBranch('T6 Branch');
    const register = await createCashRegisterService({ storeId: PREVIEW_STORE_ID, branchId, name: 'T6 Caja' }, { userId: ownerId });
    await openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 0 }, { userId: ownerId, isOwner: true });

    const error = await rejectionOf(
      updateStoreCashSettingsService(
        { storeId: PREVIEW_STORE_ID, mode: CashRegisterMode.DISABLED, closeTolerance: 0, blindClose: true, largeExpenseThreshold: null },
        { userId: ownerId },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SETTINGS_OPEN_SHIFTS);
  });
});

describe('ajustes: tienda fuera de la bandera (spec §4.18)', () => {
  it('rechaza con NOT_AVAILABLE al intentar un modo distinto de DISABLED', async () => {
    const error = await rejectionOf(
      updateStoreCashSettingsService(
        { storeId: storeOutsideId, mode: CashRegisterMode.OPTIONAL, closeTolerance: 0, blindClose: true, largeExpenseThreshold: null },
        { userId: ownerId },
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

    const rows = await prisma.storeCashSettings.findMany({ where: { storeId: storeOutsideId } });
    expect(rows).toHaveLength(0);
  });
});
