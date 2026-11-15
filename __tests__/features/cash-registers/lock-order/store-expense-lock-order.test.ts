/**
 * Gastos fuera de caja — orden de bloqueos (spec §4.0 "La regla de orden",
 * §4.15, §9.1; tasks.md etapa 18)
 *
 * - Crear con sucursal: store KEY SHARE → branch KEY SHARE
 *   (lockOpenBranchForStockData) → `isBranchOfStoreData` (branch.findFirst,
 *   DESPUÉS del bloqueo de la sucursal y ANTES del insert) → insert
 *   [store, branch]. Sucursal archivada o de otra tienda: rechaza con
 *   `errors.branch.notFound` sin insertar.
 * - Crear sin sucursal: store → insert, sin ninguna consulta de branches.
 * - Anular: store → `updateMany` condicionado (`voidedAt: null` y la tienda);
 *   si no cambió nada, `findFirst` en la misma transacción distingue "ya
 *   anulado" de "no existe en esta tienda". Con éxito, ningún `findFirst`.
 * - Tienda fuera de la bandera (§4.18): rechaza sin abrir la transacción.
 * Ninguna consulta usa FOR UPDATE.
 *
 * Con una transacción falsa que anota cada consulta (mismo estilo que
 * `admin-lock-order.test.ts`): sin base, `@/lib/prisma` está mockeado, así
 * que nada acá llega a la base de `.env`. `cash-locks.data.ts`,
 * `lockOpenBranchForStockData` y `store-expense.data.ts` son el código real:
 * reciben `tx` por parámetro. `fireLog` se reemplaza por un espía (es un
 * efecto suelto, después de la transacción).
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const BRANCH_ID = 'branch-1';
const OWNER_ID = 'owner-1';

/** Every call the service makes, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = [];
/** Arguments of each model call, keyed like `calls`. */
let callArgs: { key: string; args: unknown }[] = [];
let branchDeletedAt: Date | null = null;
let branchExists = true;
let branchOfStore = true;
let voidCount = 1;
let expenseExists = true;
let transactionsOpened = 0;
const logs: unknown[] = [];

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

function queryRawAnswer(sql: string): unknown {
  if (sql.includes('FROM stores')) return [{ id: STORE_ID }];
  if (sql.includes('FROM branches')) return branchExists ? [{ deleted_at: branchDeletedAt }] : [];
  return [];
}

function modelAnswer(model: string, method: string, args: unknown): unknown {
  const key = `${model}.${method}`;
  if (key === 'branch.findFirst') return branchOfStore ? { id: BRANCH_ID } : null;
  if (key === 'storeExpense.create') {
    const data = (args as { data: Record<string, unknown> }).data;
    return {
      id: 'expense-new',
      storeId: data.storeId,
      branchId: data.branchId ?? null,
      category: data.category,
      amount: new Prisma.Decimal(data.amount as number),
      reason: data.reason,
      description: data.description ?? null,
      receiptUrl: data.receiptUrl ?? null,
      spentAt: data.spentAt,
      createdByUserId: data.createdByUserId,
      voidedAt: null,
      voidedByUserId: null,
      voidReason: null,
      createdAt: new Date(),
    };
  }
  if (key === 'storeExpense.updateMany') return { count: voidCount };
  if (key === 'storeExpense.findFirst') return expenseExists ? { id: 'expense-1' } : null;
  return null;
}

/** A transaction client that records each call instead of running it. */
const fakeTx = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$queryRaw') {
        return async (arg: unknown) => {
          const sql = sqlText(arg);
          calls.push(`$queryRaw: ${sql}`);
          return queryRawAnswer(sql);
        };
      }
      if (model === '$executeRaw') {
        return async (arg: unknown) => {
          calls.push(`$executeRaw: ${sqlText(arg)}`);
          return 1;
        };
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async (args: unknown) => {
              calls.push(`${model}.${method}`);
              callArgs.push({ key: `${model}.${method}`, args });
              return modelAnswer(model, method, args);
            };
          },
        },
      );
    },
  },
);

mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      transactionsOpened += 1;
      return fn(fakeTx);
    },
  },
}));
mock.module('@/features/global/utils/fire-log', () => ({
  fireLog: (params: unknown) => {
    logs.push(params);
  },
}));

const { createStoreExpenseService } = await import('@/features/cash-registers/services/create-store-expense.service');
const { voidStoreExpenseService } = await import('@/features/cash-registers/services/void-store-expense.service');

beforeEach(() => {
  calls = [];
  callArgs = [];
  branchDeletedAt = null;
  branchExists = true;
  branchOfStore = true;
  voidCount = 1;
  expenseExists = true;
  transactionsOpened = 0;
  logs.length = 0;
});

/** Awaits a call and returns its error message, or null. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

function expenseInput(overrides: Record<string, unknown> = {}) {
  return {
    storeId: STORE_ID,
    branchId: BRANCH_ID as string | null,
    category: 'STORE_EXPENSE' as const,
    amount: 300000,
    reason: 'Alquiler',
    description: null,
    receiptUrl: null,
    spentAt: '2026-11-15',
    ...overrides,
  };
}

const LOCK_TIMEOUT = "$executeRaw: SET LOCAL lock_timeout = '10s'";
const STORE_LOCK = '$queryRaw: SELECT id FROM stores WHERE id = ? FOR KEY SHARE';
const BRANCH_LOCK = '$queryRaw: SELECT deleted_at FROM branches WHERE id = ? FOR KEY SHARE';

function noForUpdate() {
  expect(calls.some((call) => /FOR UPDATE/i.test(call))).toBe(false);
}

describe('crear gasto con sucursal: tienda → sucursal KEY SHARE → ¿es de la tienda? → insert (spec §4.15)', () => {
  it('orden exacto; el chequeo de tienda va después del bloqueo de la sucursal y antes del insert', async () => {
    const result = await createStoreExpenseService(expenseInput(), { userId: OWNER_ID });

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, BRANCH_LOCK, 'branch.findFirst', 'storeExpense.create']);
    expect(calls.indexOf(BRANCH_LOCK)).toBeLessThan(calls.indexOf('branch.findFirst'));
    expect(calls.indexOf('branch.findFirst')).toBeLessThan(calls.indexOf('storeExpense.create'));
    noForUpdate();

    // isBranchOfStoreData filters by the branch AND the store
    const branchQuery = callArgs.find((call) => call.key === 'branch.findFirst')?.args as { where: Record<string, unknown> };
    expect(branchQuery.where).toEqual({ id: BRANCH_ID, storeId: STORE_ID });

    expect(result.id).toBe('expense-new');
    expect(result.amount).toBe(300000);
    expect(result.branchId).toBe(BRANCH_ID);
  });

  it('guarda el primer instante del día argentino (00:00 ART = 03:00 UTC) y quién lo cargó', async () => {
    await createStoreExpenseService(expenseInput(), { userId: OWNER_ID });

    const data = (callArgs.find((call) => call.key === 'storeExpense.create')?.args as { data: Record<string, unknown> }).data;
    expect((data.spentAt as Date).toISOString()).toBe('2026-11-15T03:00:00.000Z');
    expect(data.createdByUserId).toBe(OWNER_ID);
    expect(data.storeId).toBe(STORE_ID);
  });

  it('deja el historial de actividad STORE_EXPENSE_CREATED después de confirmar', async () => {
    await createStoreExpenseService(expenseInput(), { userId: OWNER_ID });

    expect(logs).toEqual([
      {
        userId: OWNER_ID,
        storeId: STORE_ID,
        action: ACTIVITY_ACTIONS.STORE_EXPENSE_CREATED,
        entityType: ENTITY_TYPES.STORE_EXPENSE,
        entityId: 'expense-new',
        metadata: { category: 'STORE_EXPENSE', amount: 300000, branchId: BRANCH_ID },
      },
    ]);
  });

  it('sucursal archivada: rechaza con errors.branch.notFound después de su bloqueo, sin insertar ni loguear', async () => {
    branchDeletedAt = new Date('2026-11-01');

    const error = await rejectionOf(createStoreExpenseService(expenseInput(), { userId: OWNER_ID }));

    expect(error).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, BRANCH_LOCK]);
    expect(logs).toHaveLength(0);
  });

  it('sucursal que no existe: mismo rechazo', async () => {
    branchExists = false;

    const error = await rejectionOf(createStoreExpenseService(expenseInput(), { userId: OWNER_ID }));

    expect(error).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    expect(calls).not.toContain('storeExpense.create');
  });

  it('sucursal de otra tienda: rechaza después del bloqueo y del chequeo, sin insertar', async () => {
    branchOfStore = false;

    const error = await rejectionOf(createStoreExpenseService(expenseInput(), { userId: OWNER_ID }));

    expect(error).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, BRANCH_LOCK, 'branch.findFirst']);
    expect(logs).toHaveLength(0);
  });
});

describe('crear gasto sin sucursal (toda la tienda)', () => {
  it('tienda → insert, sin ninguna consulta de branches', async () => {
    const result = await createStoreExpenseService(expenseInput({ branchId: null }), { userId: OWNER_ID });

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, 'storeExpense.create']);
    expect(calls.some((call) => call.includes('branches') || call.startsWith('branch.'))).toBe(false);
    noForUpdate();
    expect(result.branchId).toBeNull();
  });
});

describe('anular gasto: tienda → updateMany condicionado (spec §4.15)', () => {
  it('con éxito: tienda → updateMany, sin findFirst; condición voidedAt null y la tienda', async () => {
    await voidStoreExpenseService({ expenseId: 'expense-1', storeId: STORE_ID, reason: 'Cargado dos veces' }, { userId: OWNER_ID });

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, 'storeExpense.updateMany']);
    noForUpdate();

    const update = callArgs.find((call) => call.key === 'storeExpense.updateMany')?.args as {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    };
    expect(update.where).toEqual({ id: 'expense-1', storeId: STORE_ID, voidedAt: null });
    expect(update.data.voidedByUserId).toBe(OWNER_ID);
    expect(update.data.voidReason).toBe('Cargado dos veces');
    expect(update.data.voidedAt).toBeInstanceOf(Date);

    expect(logs).toEqual([
      {
        userId: OWNER_ID,
        storeId: STORE_ID,
        action: ACTIVITY_ACTIONS.STORE_EXPENSE_VOIDED,
        entityType: ENTITY_TYPES.STORE_EXPENSE,
        entityId: 'expense-1',
      },
    ]);
  });

  it('ya anulado: updateMany no cambia nada → findFirst (misma transacción) → STORE_EXPENSE_ALREADY_VOIDED', async () => {
    voidCount = 0;
    expenseExists = true;

    const error = await rejectionOf(
      voidStoreExpenseService({ expenseId: 'expense-1', storeId: STORE_ID, reason: 'x' }, { userId: OWNER_ID }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_ALREADY_VOIDED);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, 'storeExpense.updateMany', 'storeExpense.findFirst']);
    expect(transactionsOpened).toBe(1);
    const lookup = callArgs.find((call) => call.key === 'storeExpense.findFirst')?.args as { where: Record<string, unknown> };
    expect(lookup.where).toEqual({ id: 'expense-1', storeId: STORE_ID });
    expect(logs).toHaveLength(0);
  });

  it('no existe en esta tienda: STORE_EXPENSE_NOT_FOUND', async () => {
    voidCount = 0;
    expenseExists = false;

    const error = await rejectionOf(
      voidStoreExpenseService({ expenseId: 'expense-x', storeId: STORE_ID, reason: 'x' }, { userId: OWNER_ID }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_NOT_FOUND);
    expect(logs).toHaveLength(0);
  });
});

describe('bandera (spec §4.18)', () => {
  it('una tienda fuera de la lista de prueba: crear y anular rechazan sin abrir la transacción', async () => {
    const createError = await rejectionOf(createStoreExpenseService(expenseInput({ storeId: 'not-in-preview' }), { userId: OWNER_ID }));
    const voidError = await rejectionOf(
      voidStoreExpenseService({ expenseId: 'expense-1', storeId: 'not-in-preview', reason: 'x' }, { userId: OWNER_ID }),
    );

    expect(createError).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
    expect(voidError).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
    expect(transactionsOpened).toBe(0);
    expect(calls).toEqual([]);
  });
});
