/**
 * Abrir turno — orden de bloqueos (spec §4.0 "La regla de orden", §4.3, §9.1)
 *
 * store KEY SHARE → getStoreCashSettingsData (adentro de la transacción,
 * después de la tienda) → employee SHARE (no el dueño) → branch KEY SHARE →
 * register NO KEY UPDATE → insert del turno [store, branch, register].
 * Ningún insert antes de esos bloqueos; ninguna consulta en FOR UPDATE sobre
 * cash_registers, cash_shifts o store_employees.
 *
 * Con una transacción falsa que anota cada consulta (mismo estilo que
 * `__tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts`):
 * sin base, `@/lib/prisma` está mockeado, así que nada acá llega a la base de
 * `.env`. `cash-locks.data.ts`, `get-store-cash-settings.data.ts`,
 * `list-openable-registers.data.ts`, `open-cash-shift.data.ts` y
 * `lockOpenBranchForStockData` son el código real: reciben `tx` por parámetro,
 * así que corren contra la transacción falsa sin que haga falta mockearlos.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

// A store inside the release flag (§4.18) — otherwise getStoreCashSettingsData
// forces DISABLED before any lock is taken, regardless of the stored row.
const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const BRANCH_ID = 'branch-1';
const REGISTER_ID = 'register-1';
const OWNER_ID = 'owner-1';
const EMPLOYEE_ID = 'employee-1';

/** Every call the service makes, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = [];
/** `lockActiveCashOperatorData`'s answer for a non-owner; `null` = no active-employee row. */
let operatorRow: { id: string; can_operate_cash_register: boolean } | null = {
  id: 'employee-row-1',
  can_operate_cash_register: true,
};

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

function queryRawAnswer(sql: string): unknown {
  if (sql.includes('FROM stores')) return [{ id: STORE_ID }];
  if (sql.includes('FROM store_employees')) return operatorRow ? [operatorRow] : [];
  if (sql.includes('FROM branches')) return [{ deleted_at: null }];
  if (sql.includes('FROM cash_registers')) {
    return [
      {
        id: REGISTER_ID,
        store_id: STORE_ID,
        branch_id: BRANCH_ID,
        name: 'Caja 1',
        last_closed_cash: new Prisma.Decimal(0),
        deleted_at: null,
      },
    ];
  }
  return [];
}

function modelAnswer(model: string, method: string): unknown {
  const key = `${model}.${method}`;
  if (key === 'storeCashSettings.findUnique') {
    return { mode: 'OPTIONAL', closeTolerance: new Prisma.Decimal(0), blindClose: true, largeExpenseThreshold: null };
  }
  if (key === 'store.findUnique') return { ownerId: OWNER_ID };
  if (key === 'subscription.findUnique') return { accountType: 'PRO' };
  if (key === 'cashRegister.findMany') {
    return [{ id: REGISTER_ID, name: 'Caja 1', lastClosedCash: new Prisma.Decimal(0), createdAt: new Date('2020-01-01'), shifts: [] }];
  }
  if (key === 'cashShift.findFirst') return null;
  if (key === 'cashShift.create') return { id: 'shift-new', openedAt: new Date('2026-11-11T10:00:00Z') };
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
            return async () => {
              calls.push(`${model}.${method}`);
              return modelAnswer(model, method);
            };
          },
        },
      );
    },
  },
);

mock.module('@/lib/prisma', () => ({
  prisma: { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx) },
}));
// Fire-and-forget side effect (spec §4.13) — not what this test is about.
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: () => {},
}));

const { openCashShiftService } = await import('@/features/cash-registers/services/open-cash-shift.service');

beforeEach(() => {
  calls = [];
  operatorRow = { id: 'employee-row-1', can_operate_cash_register: true };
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

function open(actor: { userId: string; isOwner: boolean }) {
  return openCashShiftService({ storeId: STORE_ID, branchId: BRANCH_ID, registerId: REGISTER_ID, countedCash: 0 }, actor);
}

const LOCK_TIMEOUT = "$executeRaw: SET LOCAL lock_timeout = '10s'";
const STORE_LOCK = '$queryRaw: SELECT id FROM stores WHERE id = ? FOR KEY SHARE';
const EMPLOYEE_LOCK =
  '$queryRaw: SELECT id, can_operate_cash_register FROM store_employees WHERE store_id = ? AND user_id = ? AND is_active FOR SHARE';
const BRANCH_LOCK = '$queryRaw: SELECT deleted_at FROM branches WHERE id = ? FOR KEY SHARE';
const REGISTER_LOCK =
  '$queryRaw: SELECT id, store_id, branch_id, name, last_closed_cash, deleted_at FROM cash_registers WHERE id = ? FOR NO KEY UPDATE';

describe('abrir turno: orden de bloqueos (dueño) — sin la fila de empleado', () => {
  it('tienda → ajustes → sucursal → caja → cajas abribles → último cerrado → insert, en ese orden exacto', async () => {
    const result = await open({ userId: OWNER_ID, isOwner: true });

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      'storeCashSettings.findUnique',
      BRANCH_LOCK,
      REGISTER_LOCK,
      'store.findUnique',
      'subscription.findUnique',
      'cashRegister.findMany',
      'cashShift.findFirst',
      'cashShift.create',
    ]);
    expect(result.shiftId).toBe('shift-new');
  });
});

describe('abrir turno: orden de bloqueos (empleado) — con la fila de empleado SHARE', () => {
  it('tienda → ajustes → empleado SHARE → sucursal → caja → cajas abribles → último cerrado → insert', async () => {
    const result = await open({ userId: EMPLOYEE_ID, isOwner: false });

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      'storeCashSettings.findUnique',
      EMPLOYEE_LOCK,
      BRANCH_LOCK,
      REGISTER_LOCK,
      'store.findUnique',
      'subscription.findUnique',
      'cashRegister.findMany',
      'cashShift.findFirst',
      'cashShift.create',
    ]);
    expect(result.shiftId).toBe('shift-new');
  });

  it('empleado sin fila activa: rechaza sin tocar la sucursal ni la caja, sin ningún insert', async () => {
    operatorRow = null;

    const error = await rejectionOf(open({ userId: EMPLOYEE_ID, isOwner: false }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, 'storeCashSettings.findUnique', EMPLOYEE_LOCK]);
  });

  it('empleado activo sin "Operar caja": rechaza igual, sin tocar la sucursal ni la caja', async () => {
    operatorRow = { id: 'employee-row-1', can_operate_cash_register: false };

    const error = await rejectionOf(open({ userId: EMPLOYEE_ID, isOwner: false }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, 'storeCashSettings.findUnique', EMPLOYEE_LOCK]);
  });
});

describe('abrir turno: ninguna consulta usa FOR UPDATE sobre cajas, turnos o empleados (spec §4.0, §9.1)', () => {
  it('cada bloqueo es KEY SHARE, NO KEY UPDATE o SHARE — nunca FOR UPDATE', async () => {
    await open({ userId: EMPLOYEE_ID, isOwner: false });

    const rawCalls = calls.filter((call) => call.startsWith('$queryRaw') || call.startsWith('$executeRaw'));
    expect(rawCalls.length).toBeGreaterThan(0);
    for (const call of rawCalls) {
      expect(call.includes('FOR UPDATE')).toBe(false);
    }
  });

  it('el insert del turno es la última llamada: nada se escribe antes de tomar tienda, empleado, sucursal y caja', async () => {
    await open({ userId: EMPLOYEE_ID, isOwner: false });

    expect(calls.at(-1)).toBe('cashShift.create');
    expect(calls.indexOf('cashShift.create')).toBeGreaterThan(calls.indexOf(REGISTER_LOCK));
  });
});
