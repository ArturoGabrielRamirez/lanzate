/**
 * Bajas de empleados e invitaciones — orden de bloqueos (spec §4.0 "La regla
 * de orden", §4.12, §9.1; tasks.md etapa 14a)
 *
 * - Quitar empleado / renunciar: SET LOCAL → tienda KEY SHARE → empleado NO KEY
 *   UPDATE (por id) → turno abierto de esa persona (lectura simple) → [si hay
 *   turno: caja NO KEY UPDATE → turno NO KEY UPDATE → totales → cierre → caja]
 *   → update del empleado.
 * - Editar permisos: igual, con el "antes" del historial leído bajo el bloqueo;
 *   el cierre solo si "Operar caja" pasa de true a false.
 * - Aceptar invitación: SET LOCAL → tienda KEY SHARE → advisory
 *   employee_accept:<storeId>:<userId> → empleado NO KEY UPDATE por tienda y
 *   usuario → (activo: rechaza; si no: upsert + invitación ACCEPTED). El
 *   advisory va ANTES del SELECT. La cancelación de la invitación rechazada
 *   corre DESPUÉS de la transacción, con el cliente global.
 * Ninguna consulta usa FOR UPDATE.
 *
 * Con una transacción falsa que anota cada consulta (mismo estilo que
 * `close-shift-lock-order.test.ts` y `open-shift-lock-order.test.ts`): sin
 * base, `@/lib/prisma` está mockeado, así que nada acá llega a la base de
 * `.env`. `getShiftMoneyLinesData` lee con el cliente global (viene de la
 * etapa 4), por eso se mockea aparte. Los casos de sucursal y tienda son de la
 * etapa 14b y no están acá.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import type { EditEmployeePayload } from '@/features/employees/types/employee.types';

const STORE_ID = 'store-lifecycle-1';
const OWNER_ID = 'owner-1';
const EMPLOYEE_ID = 'employee-row-1';
const EMPLOYEE_USER_ID = 'employee-user-1';
const REGISTER_ID = 'register-1';
const SHIFT_ID = 'shift-1';
const BRANCH_ID = 'branch-1';

/** Every call made INSIDE the transaction, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = [];
/** Calls made with the global client (outside any transaction), plus a `--tx-done--` marker when a transaction ends. */
let outside: string[] = [];
/** `notifyCashEvent` events. */
let notified: Array<Record<string, unknown>> = [];

/** Per-test knobs. */
let hasOpenShift = false;
let shiftStatus: 'OPEN' | 'CLOSED' = 'OPEN';
let employeeRow: { store_id: string; is_active: boolean; can_operate_cash_register: boolean } | null = null;
/** The row `lockStoreEmployeeByUserForCashData` answers with; `null` = the person was never an employee. */
let employeeByUserRow: { id: string; is_active: boolean } | null = null;
/** What the global client answers to `storeInvitation.findUnique`. */
let invitationRow: Record<string, unknown> | null = null;

function resetKnobs() {
  hasOpenShift = false;
  shiftStatus = 'OPEN';
  employeeRow = { store_id: STORE_ID, is_active: true, can_operate_cash_register: true };
  employeeByUserRow = null;
  invitationRow = {
    id: 'invitation-1',
    token: 'token-1',
    storeId: STORE_ID,
    email: 'invitee@test.com',
    role: 'EMPLOYEE',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 86_400_000),
    store: { name: 'Tienda', subdomain: 'tienda', ownerId: OWNER_ID },
    can_operate_cash_register: true,
  };
}

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

function queryRawAnswer(sql: string): unknown {
  if (sql.includes('FROM stores')) return [{ id: STORE_ID }];
  if (sql.includes('FROM store_employees WHERE store_id')) {
    return employeeByUserRow ? [employeeByUserRow] : [];
  }
  if (sql.includes('FROM store_employees WHERE id')) {
    return employeeRow ? [{ id: EMPLOYEE_ID, user_id: EMPLOYEE_USER_ID, ...employeeRow }] : [];
  }
  if (sql.includes('FROM cash_registers')) {
    return [{ id: REGISTER_ID, store_id: STORE_ID, branch_id: BRANCH_ID, name: 'Caja 1', last_closed_cash: new Prisma.Decimal(0), deleted_at: null }];
  }
  if (sql.includes('FROM cash_shifts')) {
    return [
      {
        id: SHIFT_ID,
        store_id: STORE_ID,
        branch_id: BRANCH_ID,
        register_id: REGISTER_ID,
        status: shiftStatus,
        opened_by_user_id: EMPLOYEE_USER_ID,
        opening_counted_cash: new Prisma.Decimal(1000),
        revealed_counted_cash: null,
        expected_revealed_at: null,
      },
    ];
  }
  return [];
}

function modelAnswer(model: string, method: string): unknown {
  const key = `${model}.${method}`;
  if (key === 'cashShift.findFirst') return hasOpenShift ? { id: SHIFT_ID } : null;
  if (key === 'cashShift.findUnique') return { registerId: REGISTER_ID };
  if (key === 'storeEmployee.findUnique') return { role: 'EMPLOYEE', can_operate_cash_register: true, position: null, department: null };
  if (key === 'storeEmployee.update') return { id: EMPLOYEE_ID, userId: EMPLOYEE_USER_ID };
  if (key === 'storeEmployee.upsert') return { id: 'employee-new', userId: EMPLOYEE_USER_ID };
  if (key === 'storeInvitation.update') return { id: 'invitation-1' };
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
          // Both the tagged-template form (SET LOCAL) and the Prisma.sql form (advisory) end up here.
          const text = Array.isArray(arg) ? (arg as string[]).join('?') : sqlText(arg);
          calls.push(`$executeRaw: ${text.replace(/\s+/g, ' ').trim()}`);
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

function globalAnswer(model: string, method: string): unknown {
  const key = `${model}.${method}`;
  if (key === 'storeInvitation.findUnique') return invitationRow;
  if (key === 'storeInvitation.updateMany') return { count: 1 };
  if (key === 'store.findUnique') {
    return { owner: { id: OWNER_ID, deletionRequestedAt: null, isDeletionCancelled: false, isAnonymized: false } };
  }
  if (key === 'user.findUnique') return { id: 'user-x', email: 'x@test.com', displayName: 'Persona', username: 'persona' };
  return null;
}

const fakeGlobalPrisma = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$transaction') {
        return async (fn: (tx: unknown) => Promise<unknown>) => {
          try {
            return await fn(fakeTx);
          } finally {
            outside.push('--tx-done--');
          }
        };
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async () => {
              outside.push(`${model}.${method}`);
              return globalAnswer(model, method);
            };
          },
        },
      );
    },
  },
);

mock.module('@/lib/prisma', () => ({ prisma: fakeGlobalPrisma }));
// Reads with the global connection (stage 4 design) — not what this test is about.
mock.module('@/features/cash-registers/data/get-shift-money-lines.data', () => ({
  getShiftMoneyLinesData: async (_shiftId: string, openingCountedCash: number) => ({
    openingCountedCash,
    cashCollected: 500,
    cashRefundedFromDrawer: 0,
    movementsIncome: 0,
    movementsExpense: 0,
    otherMethodLines: [],
  }),
}));
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: (event: Record<string, unknown>) => {
    notified.push(event);
  },
}));
// Side effects after the transaction (mail, activity log): nothing to see here.
mock.module('@/features/global/services/email.service', () => ({ sendEmail: async () => ({}) }));
mock.module('@/features/global/data/insert-activity-log.data', () => ({ insertActivityLog: async () => ({}) }));

const { removeEmployeeService, leaveStoreService, editEmployeeService } = await import(
  '@/features/employees/services/employee-management.service'
);
const { acceptInvitationService } = await import('@/features/employees/services/invitation-acceptance.service');

beforeEach(() => {
  calls = [];
  outside = [];
  notified = [];
  resetKnobs();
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

const LOCK_TIMEOUT = "$executeRaw: SET LOCAL lock_timeout = '10s'";
const STORE_LOCK = '$queryRaw: SELECT id FROM stores WHERE id = ? FOR KEY SHARE';
const EMPLOYEE_BY_ID_LOCK =
  '$queryRaw: SELECT id, store_id, user_id, is_active, can_operate_cash_register FROM store_employees WHERE id = ? FOR NO KEY UPDATE';
const ADVISORY_LOCK = '$executeRaw: SELECT pg_advisory_xact_lock(hashtext(?))';
const EMPLOYEE_BY_USER_LOCK =
  '$queryRaw: SELECT id, is_active FROM store_employees WHERE store_id = ? AND user_id = ? FOR NO KEY UPDATE';
const REGISTER_LOCK =
  '$queryRaw: SELECT id, store_id, branch_id, name, last_closed_cash, deleted_at FROM cash_registers WHERE id = ? FOR NO KEY UPDATE';
const SHIFT_FOR_CLOSE_LOCK =
  '$queryRaw: SELECT id, store_id, branch_id, register_id, status, opened_by_user_id, opening_counted_cash, revealed_counted_cash, expected_revealed_at FROM cash_shifts WHERE id = ? FOR NO KEY UPDATE';

/** The close without a count, from "which shift" to "the register's lastClosedCash". */
const AUTO_CLOSE_SEQUENCE = [
  'cashShift.findUnique',
  REGISTER_LOCK,
  SHIFT_FOR_CLOSE_LOCK,
  'cashShiftMethodTotal.createMany',
  'cashShift.update',
  'cashRegister.update',
];

function editPayload(overrides: Partial<EditEmployeePayload> = {}): EditEmployeePayload {
  return {
    role: 'EMPLOYEE',
    can_create_orders: false,
    can_update_orders: false,
    can_create_products: false,
    can_update_products: false,
    can_manage_stock: false,
    can_approve_batch_adjustments: false,
    can_process_refunds: false,
    can_view_reports: false,
    can_manage_employees: false,
    can_manage_branches: false,
    can_manage_store: false,
    can_manage_promotions: false,
    can_operate_cash_register: true,
    can_record_cash_movements: true,
    can_supervise_cash_registers: false,
    ...overrides,
  };
}

function removeEmployee(storeId = STORE_ID) {
  return removeEmployeeService(EMPLOYEE_ID, OWNER_ID, storeId, EMPLOYEE_USER_ID, 'empleado@test.com', 'Empleado', 'Tienda', 'Dueño');
}

describe('quitar empleado: orden de bloqueos', () => {
  it('sin turno abierto: tienda → empleado NO KEY UPDATE → turno (lectura) → update del empleado, sin tocar caja ni turno', async () => {
    await removeEmployee();

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, EMPLOYEE_BY_ID_LOCK, 'cashShift.findFirst', 'storeEmployee.update']);
    expect(notified).toEqual([]);
  });

  it('con turno abierto: tienda → empleado → turno (lectura) → caja → turno → totales → cierre → caja → update del empleado', async () => {
    hasOpenShift = true;

    await removeEmployee();

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      EMPLOYEE_BY_ID_LOCK,
      'cashShift.findFirst',
      ...AUTO_CLOSE_SEQUENCE,
      'storeEmployee.update',
    ]);
    // The employee lock is strictly BEFORE the register and the shift.
    expect(calls.indexOf(EMPLOYEE_BY_ID_LOCK)).toBeLessThan(calls.indexOf(REGISTER_LOCK));
    expect(calls.indexOf(STORE_LOCK)).toBeLessThan(calls.indexOf(EMPLOYEE_BY_ID_LOCK));
    // No closing withdrawal: nobody counted.
    expect(calls).not.toContain('cashMovement.create');
  });

  it('avisa SHIFT_AUTO_CLOSED con el cierre, quien quita como actor y la persona quitada como cajero (después del commit)', async () => {
    hasOpenShift = true;

    await removeEmployee();

    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({
      kind: 'SHIFT_AUTO_CLOSED',
      storeId: STORE_ID,
      actorUserId: OWNER_ID,
      shiftId: SHIFT_ID,
      closeKind: 'AUTO_EMPLOYEE_DEACTIVATED',
      cashierUserId: EMPLOYEE_USER_ID,
      closingExpectedCash: 1500,
    });
  });

  it('el turno ya estaba CLOSED al releerlo bajo el bloqueo: no cierra nada, no avisa, y la baja sigue', async () => {
    hasOpenShift = true;
    shiftStatus = 'CLOSED';

    await removeEmployee();

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      EMPLOYEE_BY_ID_LOCK,
      'cashShift.findFirst',
      'cashShift.findUnique',
      REGISTER_LOCK,
      SHIFT_FOR_CLOSE_LOCK,
      'storeEmployee.update',
    ]);
    expect(notified).toEqual([]);
  });

  it('un empleado de OTRA tienda (o que no existe): notFound justo después del bloqueo de empleado, sin leer turnos ni escribir', async () => {
    employeeRow = { store_id: 'another-store', is_active: true, can_operate_cash_register: true };

    const error = await rejectionOf(removeEmployee());

    expect(error).toBe('errors.employees.notFound');
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, EMPLOYEE_BY_ID_LOCK]);
    expect(outside).not.toContain('storeInvitation.updateMany'); // the pending-invitation cleanup never runs
  });

  it('la limpieza de invitaciones pendientes corre DESPUÉS de la transacción, con el cliente global', async () => {
    await removeEmployee();

    expect(outside.indexOf('--tx-done--')).toBeGreaterThanOrEqual(0);
    expect(outside.indexOf('storeInvitation.updateMany')).toBeGreaterThan(outside.indexOf('--tx-done--'));
  });
});

describe('renunciar: orden de bloqueos', () => {
  it('con turno abierto: el mismo camino que quitar, con quien renuncia como actor', async () => {
    hasOpenShift = true;

    await leaveStoreService(EMPLOYEE_ID, STORE_ID, EMPLOYEE_USER_ID);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      EMPLOYEE_BY_ID_LOCK,
      'cashShift.findFirst',
      ...AUTO_CLOSE_SEQUENCE,
      'storeEmployee.update',
    ]);
    expect(notified[0]).toMatchObject({ kind: 'SHIFT_AUTO_CLOSED', actorUserId: EMPLOYEE_USER_ID, cashierUserId: EMPLOYEE_USER_ID });
  });

  it('sin turno abierto: no cierra nada', async () => {
    await leaveStoreService(EMPLOYEE_ID, STORE_ID, EMPLOYEE_USER_ID);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, EMPLOYEE_BY_ID_LOCK, 'cashShift.findFirst', 'storeEmployee.update']);
    expect(notified).toEqual([]);
  });
});

describe('quitar "Operar caja" (editar permisos): orden de bloqueos', () => {
  it('true → false con turno: tienda → empleado → antes del historial (bajo el bloqueo) → turno → cierre sin conteo → update', async () => {
    hasOpenShift = true;

    await editEmployeeService(EMPLOYEE_ID, editPayload({ can_operate_cash_register: false }), OWNER_ID, STORE_ID);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      EMPLOYEE_BY_ID_LOCK,
      'storeEmployee.findUnique',
      'cashShift.findFirst',
      ...AUTO_CLOSE_SEQUENCE,
      'storeEmployee.update',
    ]);
    expect(notified[0]).toMatchObject({ kind: 'SHIFT_AUTO_CLOSED', closeKind: 'AUTO_PERMISSION_REMOVED', actorUserId: OWNER_ID });
  });

  it('true → false sin turno: lee el turno, no hay nada que cerrar, actualiza', async () => {
    await editEmployeeService(EMPLOYEE_ID, editPayload({ can_operate_cash_register: false }), OWNER_ID, STORE_ID);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, EMPLOYEE_BY_ID_LOCK, 'storeEmployee.findUnique', 'cashShift.findFirst', 'storeEmployee.update']);
    expect(notified).toEqual([]);
  });

  it('el permiso se queda en true: no lee ni cierra ningún turno', async () => {
    hasOpenShift = true;

    await editEmployeeService(EMPLOYEE_ID, editPayload({ can_operate_cash_register: true, can_view_reports: true }), OWNER_ID, STORE_ID);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, EMPLOYEE_BY_ID_LOCK, 'storeEmployee.findUnique', 'storeEmployee.update']);
    expect(notified).toEqual([]);
  });

  it('la fila ya tenía el permiso apagado (false → false): no cierra turnos (spec 4.12: solo si pasa de true a false)', async () => {
    hasOpenShift = true;
    employeeRow = { store_id: STORE_ID, is_active: true, can_operate_cash_register: false };

    await editEmployeeService(EMPLOYEE_ID, editPayload({ can_operate_cash_register: false }), OWNER_ID, STORE_ID);

    expect(calls).not.toContain('cashShift.findFirst');
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, EMPLOYEE_BY_ID_LOCK, 'storeEmployee.findUnique', 'storeEmployee.update']);
  });

  it('empleado de otra tienda: notFound, sin leer ni escribir nada más', async () => {
    employeeRow = { store_id: 'another-store', is_active: true, can_operate_cash_register: true };

    const error = await rejectionOf(editEmployeeService(EMPLOYEE_ID, editPayload(), OWNER_ID, STORE_ID));

    expect(error).toBe('errors.employees.notFound');
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, EMPLOYEE_BY_ID_LOCK]);
  });
});

describe('aceptar una invitación: orden de bloqueos', () => {
  it('sin fila de empleado: tienda → advisory → empleado por tienda y usuario → upsert → invitación ACCEPTED', async () => {
    const employee = await acceptInvitationService('token-1', EMPLOYEE_USER_ID, 'invitee@test.com');

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      ADVISORY_LOCK,
      EMPLOYEE_BY_USER_LOCK,
      'storeEmployee.upsert',
      'storeInvitation.update',
    ]);
    expect(employee.id).toBe('employee-new');
  });

  it('el advisory va ANTES del SELECT de store_employees, y la tienda antes del advisory', async () => {
    await acceptInvitationService('token-1', EMPLOYEE_USER_ID, 'invitee@test.com');

    expect(calls.indexOf(STORE_LOCK)).toBeLessThan(calls.indexOf(ADVISORY_LOCK));
    expect(calls.indexOf(ADVISORY_LOCK)).toBeLessThan(calls.indexOf(EMPLOYEE_BY_USER_LOCK));
  });

  it('fila inactiva: igual que sin fila (vuelve por el upsert)', async () => {
    employeeByUserRow = { id: EMPLOYEE_ID, is_active: false };

    await acceptInvitationService('token-1', EMPLOYEE_USER_ID, 'invitee@test.com');

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      ADVISORY_LOCK,
      EMPLOYEE_BY_USER_LOCK,
      'storeEmployee.upsert',
      'storeInvitation.update',
    ]);
  });

  it('empleado activo: rechaza justo después del bloqueo del empleado, sin upsert ni invitación ACCEPTED', async () => {
    employeeByUserRow = { id: EMPLOYEE_ID, is_active: true };

    const error = await rejectionOf(acceptInvitationService('token-1', EMPLOYEE_USER_ID, 'invitee@test.com'));

    expect(error).toBe('errors.employees.alreadyMember');
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, ADVISORY_LOCK, EMPLOYEE_BY_USER_LOCK]);
  });

  it('empleado activo: la cancelación corre DESPUÉS de la transacción (sentencia aparte, condicionada a PENDING)', async () => {
    employeeByUserRow = { id: EMPLOYEE_ID, is_active: true };

    await rejectionOf(acceptInvitationService('token-1', EMPLOYEE_USER_ID, 'invitee@test.com'));

    const txDone = outside.indexOf('--tx-done--');
    expect(txDone).toBeGreaterThanOrEqual(0);
    expect(outside.indexOf('storeInvitation.updateMany')).toBeGreaterThan(txDone);
    // Never inside the rolled-back transaction.
    expect(calls.some((call) => call.startsWith('storeInvitation.'))).toBe(false);
  });
});

describe('ninguna consulta usa FOR UPDATE (spec §4.0, §9.1)', () => {
  it('cada bloqueo de los caminos de empleados es KEY SHARE o NO KEY UPDATE, nunca FOR UPDATE ni sobre store_employees', async () => {
    hasOpenShift = true;
    await removeEmployee();
    await leaveStoreService(EMPLOYEE_ID, STORE_ID, EMPLOYEE_USER_ID);
    await editEmployeeService(EMPLOYEE_ID, editPayload({ can_operate_cash_register: false }), OWNER_ID, STORE_ID);
    await acceptInvitationService('token-1', EMPLOYEE_USER_ID, 'invitee@test.com');

    const rawCalls = calls.filter((call) => call.startsWith('$queryRaw') || call.startsWith('$executeRaw'));
    expect(rawCalls.length).toBeGreaterThan(0);
    for (const call of rawCalls) {
      expect(call.includes('FOR UPDATE')).toBe(false);
      expect(/FOR SHARE/.test(call) && call.includes('store_employees')).toBe(false);
    }
  });
});
