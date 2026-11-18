/**
 * Server actions of stage 18: create and void an off-drawer expense (spec
 * §4.15, §7).
 *
 * Without a database: auth, the store access guard, the services and the
 * expense's store lookup are mocked. What these tests pin down:
 * - permission `can_view_reports`: without it, rejected before the service;
 *   with it, the employee passes; the owner always passes;
 * - void checks the permission against the expense's OWN store (read on the
 *   server), never against anything the client sends; an expense that
 *   doesn't exist answers `storeExpenseNotFound` without asking for access;
 * - the schema runs before the guard: a future day, `CLOSING_WITHDRAWAL` or a
 *   receipt of another store never reach the service;
 * - what reaches the service: the validated input (empty branch → null,
 *   unknown keys stripped) and the actor from the session.
 */

import { afterEach, beforeEach, describe, expect, it, mock, setSystemTime } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

const STORE_ID = PREVIEW_STORE_ID_FOR_TESTS; // inside the release flag (lo-de-mauri)
const OTHER_STORE_ID = 'other-store';
const SUPABASE = 'https://abcref.supabase.co';

let isOwner = false;
let permissions: Record<string, boolean> = {};
let accessCalls: Array<{ storeId: string; permission: string | undefined }> = [];
let serviceCalls: Array<{ name: string; input: Record<string, unknown>; actor: unknown }> = [];
let expenseStoreId: string | null = STORE_ID;
/** When set, the create service throws it (an error from inside the transaction). */
let createServiceError: string | null = null;

mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }),
}));
mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async (storeId: string, _userId: string, permission?: string) => {
    accessCalls.push({ storeId, permission });
    if (!isOwner && permission && !permissions[permission]) throw new Error('errors.forbidden');
    return { isOwner, permissions };
  },
}));
mock.module('@/features/cash-registers/data/store-expense.data', () => ({
  getStoreExpenseStoreIdData: async () => expenseStoreId,
  isBranchOfStoreData: async () => true,
  createStoreExpenseData: async () => null,
  voidStoreExpenseData: async () => 1,
  storeExpenseExistsData: async () => true,
}));
mock.module('@/features/cash-registers/services/create-store-expense.service', () => ({
  createStoreExpenseService: async (input: Record<string, unknown>, actor: unknown) => {
    serviceCalls.push({ name: 'create', input, actor });
    if (createServiceError) throw new Error(createServiceError);
    return { id: 'expense-new', ...input };
  },
}));
mock.module('@/features/cash-registers/services/void-store-expense.service', () => ({
  voidStoreExpenseService: async (input: Record<string, unknown>, actor: unknown) => {
    serviceCalls.push({ name: 'void', input, actor });
  },
}));

const { createStoreExpenseAction } = await import('@/features/cash-registers/actions/create-store-expense.action');
const { voidStoreExpenseAction } = await import('@/features/cash-registers/actions/void-store-expense.action');

let previousSupabaseUrl: string | undefined;

beforeEach(() => {
  isOwner = false;
  permissions = {};
  accessCalls = [];
  serviceCalls = [];
  expenseStoreId = STORE_ID;
  createServiceError = null;
  previousSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
  // 2026-11-15 10:00 ART
  setSystemTime(new Date('2026-11-15T13:00:00Z'));
});

afterEach(() => {
  setSystemTime();
  if (previousSupabaseUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = previousSupabaseUrl;
});

function createInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    storeId: STORE_ID,
    branchId: null,
    category: 'STORE_EXPENSE',
    amount: 300000,
    spentAt: '2026-11-15',
    reason: 'Alquiler',
    description: '',
    receiptUrl: null,
    ...overrides,
  };
}

describe('createStoreExpenseAction: permiso can_view_reports', () => {
  it('empleado sin "Ver reportes": rechazado antes del servicio', async () => {
    const result = await createStoreExpenseAction(createInput());

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
    expect(accessCalls).toEqual([{ storeId: STORE_ID, permission: 'can_view_reports' }]);
  });

  it('empleado con "Ver reportes": pasa', async () => {
    permissions = { can_view_reports: true };

    const result = await createStoreExpenseAction(createInput());

    expect(result.hasError).toBe(false);
    expect(serviceCalls).toHaveLength(1);
  });

  it('el dueño siempre puede', async () => {
    isOwner = true;

    const result = await createStoreExpenseAction(createInput());

    expect(result.hasError).toBe(false);
    expect(serviceCalls[0].actor).toEqual({ userId: 'user-1' });
  });

  it('otros permisos (supervisar cajas, operar caja) no alcanzan', async () => {
    permissions = { can_supervise_cash_registers: true, can_operate_cash_register: true, can_manage_store: true };

    const result = await createStoreExpenseAction(createInput());

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
  });
});

describe('createStoreExpenseAction: validación antes del servicio', () => {
  beforeEach(() => {
    isOwner = true;
  });

  it('el servicio recibe lo validado: sucursal vacía → null, descripción vacía → null, claves de más fuera', async () => {
    await createStoreExpenseAction(createInput({ branchId: '', description: '  ', createdByUserId: 'hacker', voidedAt: 'x' }));

    expect(serviceCalls[0].input).toEqual({
      storeId: STORE_ID,
      branchId: null,
      category: 'STORE_EXPENSE',
      amount: 300000,
      reason: 'Alquiler',
      description: null,
      receiptUrl: null,
      spentAt: '2026-11-15',
    });
  });

  it('con sucursal y foto de la tienda: llegan tal cual', async () => {
    const receiptUrl = `${SUPABASE}/storage/v1/object/public/receipts/${STORE_ID}/1-abc.jpg`;

    await createStoreExpenseAction(createInput({ branchId: 'branch-1', receiptUrl }));

    expect(serviceCalls[0].input).toMatchObject({ branchId: 'branch-1', receiptUrl });
  });

  it('fecha futura (mañana en Argentina): rechazada con storeExpenseDateFuture, sin servicio', async () => {
    const result = await createStoreExpenseAction(createInput({ spentAt: '2026-11-16' }));

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_FUTURE);
    expect(serviceCalls).toEqual([]);
  });

  it('CLOSING_WITHDRAWAL, monto 0 y foto de otra tienda: rechazados sin servicio', async () => {
    const closing = await createStoreExpenseAction(createInput({ category: 'CLOSING_WITHDRAWAL' }));
    const zero = await createStoreExpenseAction(createInput({ amount: 0 }));
    const foreignReceipt = await createStoreExpenseAction(
      createInput({ receiptUrl: `${SUPABASE}/storage/v1/object/public/receipts/${OTHER_STORE_ID}/1-abc.jpg` }),
    );

    expect(closing.hasError).toBe(true);
    expect(zero.hasError).toBe(true);
    expect(foreignReceipt.hasError).toBe(true);
    expect(foreignReceipt.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_RECEIPT_INVALID);
    expect(serviceCalls).toEqual([]);
  });

  it('un error del servicio (sucursal archivada) vuelve como error de la acción', async () => {
    createServiceError = 'errors.branch.notFound';

    const result = await createStoreExpenseAction(createInput({ branchId: 'branch-archived' }));

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('errors.branch.notFound');
  });
});

describe('voidStoreExpenseAction: permiso contra la tienda del gasto', () => {
  it('empleado sin "Ver reportes": rechazado antes del servicio', async () => {
    const result = await voidStoreExpenseAction({ expenseId: 'expense-1', reason: 'Duplicado' });

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
    expect(accessCalls).toEqual([{ storeId: STORE_ID, permission: 'can_view_reports' }]);
  });

  it('empleado con "Ver reportes": anula; el servicio recibe la tienda leída en el servidor', async () => {
    permissions = { can_view_reports: true };

    const result = await voidStoreExpenseAction({ expenseId: 'expense-1', reason: '  Duplicado  ', storeId: OTHER_STORE_ID });

    expect(result.hasError).toBe(false);
    expect(serviceCalls).toEqual([
      { name: 'void', input: { expenseId: 'expense-1', storeId: STORE_ID, reason: 'Duplicado' }, actor: { userId: 'user-1' } },
    ]);
  });

  it('el dueño siempre puede', async () => {
    isOwner = true;

    const result = await voidStoreExpenseAction({ expenseId: 'expense-1', reason: 'Duplicado' });

    expect(result.hasError).toBe(false);
  });

  it('el gasto es de una tienda en la que no tiene permiso: se pide el acceso a ESA tienda y se rechaza', async () => {
    expenseStoreId = OTHER_STORE_ID;
    permissions = {};

    const result = await voidStoreExpenseAction({ expenseId: 'expense-9', reason: 'x', storeId: STORE_ID });

    expect(result.hasError).toBe(true);
    expect(accessCalls).toEqual([{ storeId: OTHER_STORE_ID, permission: 'can_view_reports' }]);
    expect(serviceCalls).toEqual([]);
  });

  it('gasto que no existe: storeExpenseNotFound, sin pedir acceso ni llamar al servicio', async () => {
    expenseStoreId = null;
    isOwner = true;

    const result = await voidStoreExpenseAction({ expenseId: 'nope', reason: 'x' });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_NOT_FOUND);
    expect(accessCalls).toEqual([]);
    expect(serviceCalls).toEqual([]);
  });

  it('sin motivo: rechazado por el esquema', async () => {
    isOwner = true;

    const result = await voidStoreExpenseAction({ expenseId: 'expense-1', reason: '   ' });

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
  });
});
