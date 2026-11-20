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
 * Etapa 14b (spec §4.12): archivar sucursal, transferir la principal y
 * archivar, cerrar tienda y cierre automático.
 * - Archivar sucursal (y transferir la principal y archivar): SET LOCAL → tienda KEY SHARE
 *   (T26) → ramas FOR UPDATE → pedidos abiertos → lecturas simples de turno
 *   abierto, efectivo y pagos a proveedor (S7) → ... → UPDATE de las cajas de
 *   la sucursal. Sin la bandera de cajas no se lee nada de caja, pero las cajas
 *   se archivan igual.
 * - Cerrar tienda: SET LOCAL → tienda FOR UPDATE como hasta ahora → lecturas simples de
 *   turnos y cajas, sin ningún bloqueo de caja ni de turno.
 * - Cierre automático: primero una transacción por turno abierto (SET LOCAL →
 *   tienda KEY SHARE → caja → turno → cierre sin conteo), después la de la
 *   tienda (SET LOCAL → FOR UPDATE) que relee los turnos abiertos.
 * Ninguna consulta toma `cash_registers`, `cash_shifts` ni `cash_supplier_payments` FOR UPDATE.
 *
 * Con una transacción falsa que anota cada consulta (mismo estilo que
 * `close-shift-lock-order.test.ts` y `open-shift-lock-order.test.ts`): sin
 * base, `@/lib/prisma` está mockeado, así que nada acá llega a la base de
 * `.env`. `getShiftMoneyLinesData` lee con el cliente global (viene de la
 * etapa 4), por eso se mockea aparte. */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import type { EditEmployeePayload } from '@/features/employees/types/employee.types';

const STORE_ID = 'store-lifecycle-1';
const OWNER_ID = 'owner-1';
const EMPLOYEE_ID = 'employee-row-1';
const EMPLOYEE_USER_ID = 'employee-user-1';
const REGISTER_ID = 'register-1';
const SHIFT_ID = 'shift-1';
const BRANCH_ID = 'branch-1';
const BRANCH_2_ID = 'branch-2';
/** A store inside the cash-registers release flag; `STORE_ID` is one outside it. */
const FLAG_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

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
/** Stage 14b knobs. */
let registerWithCash = false;
let pendingPayment = false;
/** `branch.findMany` of the transaction: which of the two branches is the main one. */
let mainBranchId = BRANCH_2_ID;
/** Rows `getStoreCashLeftoversData` reads. */
let leftRegisters: Array<Record<string, unknown>> = [];
let leftPaymentIds: string[] = [];
/** The abandoned-store cron: the store it finds, the shifts the global client lists, and whether listing / closing them fails. */
let abandonedStoreId = FLAG_STORE_ID;
let listedShifts = true;
let listShiftsFails = false;
let shiftCloseFails = false;
/** Pushes `--tx-begin--` / `--tx-end--` into `calls` around every transaction (to see the cron's several). */
let markTransactions = false;
/** `insertActivityLog` calls. */
let activityLogs: Array<Record<string, unknown>> = [];

function resetKnobs() {
  registerWithCash = false;
  pendingPayment = false;
  mainBranchId = BRANCH_2_ID;
  leftRegisters = [];
  leftPaymentIds = [];
  abandonedStoreId = FLAG_STORE_ID;
  listedShifts = true;
  listShiftsFails = false;
  shiftCloseFails = false;
  markTransactions = false;
  activityLogs = [];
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
  if (key === 'cashShift.findUnique') {
    if (shiftCloseFails) throw new Error('shift close boom');
    return { registerId: REGISTER_ID };
  }
  if (key === 'storeEmployee.findUnique') return { role: 'EMPLOYEE', can_operate_cash_register: true, position: null, department: null };
  if (key === 'storeEmployee.update') return { id: EMPLOYEE_ID, userId: EMPLOYEE_USER_ID };
  if (key === 'storeEmployee.upsert') return { id: 'employee-new', userId: EMPLOYEE_USER_ID };
  if (key === 'storeInvitation.update') return { id: 'invitation-1' };
  // Stage 14b: branches and store.
  if (key === 'cashRegister.findFirst') return registerWithCash ? { id: REGISTER_ID } : null;
  if (key === 'cashSupplierPayment.findFirst') return pendingPayment ? { id: 'payment-1' } : null;
  if (key === 'cashRegister.findMany') return leftRegisters;
  if (key === 'cashSupplierPayment.findMany') return leftPaymentIds.map((id) => ({ id }));
  if (key === 'branch.findMany') {
    return [BRANCH_ID, BRANCH_2_ID].map((id) => ({ id, name: `Sucursal ${id}`, isMain: id === mainBranchId }));
  }
  if (key === 'store.findUnique') {
    return {
      deletedAt: null,
      subdomain: 'tienda',
      owner: { id: OWNER_ID, deletionRequestedAt: null, isDeletionCancelled: false, isAnonymized: false },
    };
  }
  if (method === 'findMany') return [];
  if (method === 'count') return 0;
  if (method === 'updateMany') return { count: 1 };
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
  if (key === 'store.findFirst') return { id: FLAG_STORE_ID, name: 'Tienda', subdomain: 'tienda', ownerId: OWNER_ID };
  if (key === 'store.findMany') return [{ id: abandonedStoreId, subdomain: 'tienda', ownerId: OWNER_ID }];
  if (key === 'cashShift.findMany') {
    if (listShiftsFails) throw new Error('list shifts boom');
    return listedShifts ? [{ id: SHIFT_ID, openedByUserId: EMPLOYEE_USER_ID }] : [];
  }
  return null;
}

const fakeGlobalPrisma = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$transaction') {
        return async (fn: (tx: unknown) => Promise<unknown>) => {
          if (markTransactions) calls.push('--tx-begin--');
          try {
            return await fn(fakeTx);
          } finally {
            if (markTransactions) calls.push('--tx-end--');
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
mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: async (entry: Record<string, unknown>) => {
    activityLogs.push(entry);
    return {};
  },
}));
mock.module('@/features/marketplace/services/disconnect-mercadopago.service', () => ({
  disconnectMercadoPagoService: async () => undefined,
}));

const { removeEmployeeService, leaveStoreService, editEmployeeService } = await import(
  '@/features/employees/services/employee-management.service'
);
const { acceptInvitationService } = await import('@/features/employees/services/invitation-acceptance.service');
const { deleteBranchService } = await import('@/features/stores/services/delete-branch.service');
const { transferMainAndDeleteBranchService } = await import(
  '@/features/stores/services/transfer-main-and-delete-branch.service'
);
const { deleteStoreService } = await import('@/features/stores/services/delete-store.service');
const { forceCloseAbandonedStoresService } = await import('@/features/stores/services/force-close-abandoned-stores.service');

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

// ---------------------------------------------------------------------------
// Stage 14b
// ---------------------------------------------------------------------------

const STORE_FOR_UPDATE = '$executeRaw: SELECT 1 FROM "stores" WHERE "id" = ? FOR UPDATE';
const BRANCH_LOCK = '$executeRaw: SELECT 1 FROM "branches" WHERE "id" = ? FOR UPDATE';
/** The three plain reads of `getBranchCashBlockersData`, always all three. */
const BRANCH_CASH_READS = ['cashShift.findFirst', 'cashRegister.findFirst', 'cashSupplierPayment.findFirst'];

const BRANCH_ERRORS = {
  openShifts: 'errors.branch.hasOpenCashShifts',
  cash: 'errors.branch.hasCashInRegisters',
  supplierPayments: 'errors.branch.hasSupplierPayments',
};

/** Archiving a branch with no stock and no resolution: from the store lock to the archive of the registers. */
const ARCHIVE_BRANCH_SEQUENCE = [
  LOCK_TIMEOUT,
  STORE_LOCK,
  BRANCH_LOCK,
  'branch.findMany',
  'order.count',
  ...BRANCH_CASH_READS,
  'store.findUnique',
  'variantInventory.findMany',
  'branch.update',
  'cashRegister.updateMany',
];

/** The same, for a store outside the release flag: the registers' blockers are not read. */
const ARCHIVE_BRANCH_SEQUENCE_NO_FLAG = ARCHIVE_BRANCH_SEQUENCE.filter((call) => !BRANCH_CASH_READS.includes(call));

/** What the self-service close runs after the store's FOR UPDATE, with the cash reads. */
const CLOSE_STORE_BODY = [
  'store.findUnique',
  'order.count',
  'cashShift.findFirst',
  'store.findUnique',
  'productBatch.findMany',
  'batchAdjustment.findMany',
  'cashRegister.findMany',
  'cashSupplierPayment.findMany',
  'store.findUnique',
  'store.updateMany',
  'branch.updateMany',
  'storeEmployee.updateMany',
  'storeInvitation.updateMany',
];

/** The abandoned-store cron's own transaction for a store inside the flag. */
const CRON_STORE_TRANSACTION = [
  LOCK_TIMEOUT,
  STORE_FOR_UPDATE,
  'store.findUnique',
  'cashShift.findFirst',
  'productBatch.findMany',
  'batchAdjustment.findMany',
  'order.findMany',
  'cashRegister.findMany',
  'cashSupplierPayment.findMany',
  'store.findUnique',
  'store.updateMany',
  'branch.updateMany',
  'storeEmployee.updateMany',
  'storeInvitation.updateMany',
];

const ONE_SHIFT_CLOSE_TRANSACTION = ['--tx-begin--', LOCK_TIMEOUT, STORE_LOCK, ...AUTO_CLOSE_SEQUENCE, '--tx-end--'];

describe('archivar sucursal: orden de bloqueos', () => {
  it('tienda KEY SHARE → ramas FOR UPDATE → pedidos → lecturas de caja → dueño → stock → archivo de la rama → archivo de las cajas', async () => {
    await deleteBranchService(BRANCH_ID, FLAG_STORE_ID, OWNER_ID);

    expect(calls).toEqual(ARCHIVE_BRANCH_SEQUENCE);
    expect(calls.indexOf(LOCK_TIMEOUT)).toBe(0);
    expect(calls.indexOf(STORE_LOCK)).toBe(1);
    expect(calls.indexOf(STORE_LOCK)).toBeLessThan(calls.indexOf(BRANCH_LOCK));
  });

  it('las tres lecturas de caja van DESPUÉS del bloqueo de la rama y ANTES de escribir; el UPDATE de las cajas es lo último', async () => {
    await deleteBranchService(BRANCH_ID, FLAG_STORE_ID, OWNER_ID);

    expect(calls.indexOf('cashShift.findFirst')).toBeGreaterThan(calls.indexOf(BRANCH_LOCK));
    expect(calls.indexOf('cashSupplierPayment.findFirst')).toBeLessThan(calls.indexOf('branch.update'));
    expect(calls[calls.length - 1]).toBe('cashRegister.updateMany');
  });

  it('con transferencia de stock a otra sucursal se bloquean las dos ramas, ordenadas, después de la tienda', async () => {
    await deleteBranchService(BRANCH_ID, FLAG_STORE_ID, OWNER_ID, { type: 'transfer', destinationBranchId: BRANCH_2_ID });

    expect(calls.slice(0, 4)).toEqual([LOCK_TIMEOUT, STORE_LOCK, BRANCH_LOCK, BRANCH_LOCK]);
  });

  it('con turno abierto: rechaza hasOpenCashShifts después de las tres lecturas, sin archivar la rama ni las cajas', async () => {
    hasOpenShift = true;

    const error = await rejectionOf(deleteBranchService(BRANCH_ID, FLAG_STORE_ID, OWNER_ID));

    expect(error).toBe(BRANCH_ERRORS.openShifts);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, BRANCH_LOCK, 'branch.findMany', 'order.count', ...BRANCH_CASH_READS]);
  });

  it('con efectivo (sin turno): rechaza hasCashInRegisters; con pagos pendientes solos: hasSupplierPayments', async () => {
    registerWithCash = true;
    pendingPayment = true;
    expect(await rejectionOf(deleteBranchService(BRANCH_ID, FLAG_STORE_ID, OWNER_ID))).toBe(BRANCH_ERRORS.cash);

    registerWithCash = false;
    expect(await rejectionOf(deleteBranchService(BRANCH_ID, FLAG_STORE_ID, OWNER_ID))).toBe(BRANCH_ERRORS.supplierPayments);
    expect(calls).not.toContain('cashRegister.updateMany');
    expect(calls).not.toContain('branch.update');
  });

  it('sin la bandera de cajas: no lee nada de caja y archiva las cajas igual (como antes)', async () => {
    hasOpenShift = true;
    registerWithCash = true;
    pendingPayment = true;

    await deleteBranchService(BRANCH_ID, STORE_ID, OWNER_ID);

    expect(calls).toEqual(ARCHIVE_BRANCH_SEQUENCE_NO_FLAG);
    expect(calls).toContain('cashRegister.updateMany');
  });
});

describe('transferir la principal y archivar: orden de bloqueos', () => {
  beforeEach(() => {
    mainBranchId = BRANCH_ID;
  });

  it('tienda KEY SHARE → las dos ramas FOR UPDATE → pedidos → lecturas de caja → dueño → stock → traspaso de la principal → archivo → cajas', async () => {
    await transferMainAndDeleteBranchService(BRANCH_ID, BRANCH_2_ID, FLAG_STORE_ID, OWNER_ID);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      BRANCH_LOCK,
      BRANCH_LOCK,
      'branch.findMany',
      'order.count',
      ...BRANCH_CASH_READS,
      'store.findUnique',
      'variantInventory.findMany',
      'branch.update', // the old main loses the flag
      'branch.update', // the new main gets it
      'branch.update', // the old main is archived
      'cashRegister.updateMany',
    ]);
  });

  it('con turno abierto: rechaza ANTES de pasar la principal a la otra sucursal (ningún branch.update)', async () => {
    hasOpenShift = true;

    const error = await rejectionOf(transferMainAndDeleteBranchService(BRANCH_ID, BRANCH_2_ID, FLAG_STORE_ID, OWNER_ID));

    expect(error).toBe(BRANCH_ERRORS.openShifts);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, BRANCH_LOCK, BRANCH_LOCK, 'branch.findMany', 'order.count', ...BRANCH_CASH_READS]);
  });

  it('con efectivo o con pagos pendientes: el mismo rechazo que archivar una sucursal común', async () => {
    registerWithCash = true;
    expect(await rejectionOf(transferMainAndDeleteBranchService(BRANCH_ID, BRANCH_2_ID, FLAG_STORE_ID, OWNER_ID))).toBe(
      BRANCH_ERRORS.cash,
    );

    registerWithCash = false;
    pendingPayment = true;
    expect(await rejectionOf(transferMainAndDeleteBranchService(BRANCH_ID, BRANCH_2_ID, FLAG_STORE_ID, OWNER_ID))).toBe(
      BRANCH_ERRORS.supplierPayments,
    );
  });

  it('sin la bandera de cajas: sin lecturas de caja, y las cajas se archivan igual', async () => {
    hasOpenShift = true;

    await transferMainAndDeleteBranchService(BRANCH_ID, BRANCH_2_ID, STORE_ID, OWNER_ID);

    expect(BRANCH_CASH_READS.some((read) => calls.includes(read))).toBe(false);
    expect(calls[calls.length - 1]).toBe('cashRegister.updateMany');
    expect(calls.slice(0, 2)).toEqual([LOCK_TIMEOUT, STORE_LOCK]);
  });
});

describe('cerrar tienda: orden de bloqueos', () => {
  it('tienda FOR UPDATE primero (como hoy) → solo lecturas simples de turnos y cajas; ningún bloqueo de caja ni KEY SHARE', async () => {
    await deleteStoreService(FLAG_STORE_ID, OWNER_ID);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_FOR_UPDATE, ...CLOSE_STORE_BODY]);
    expect(calls.some((call) => call.startsWith('$queryRaw'))).toBe(false);
    expect(calls.some((call) => call.includes('KEY SHARE'))).toBe(false);
  });

  it('con turno abierto: rechaza hasOpenCashShifts justo después de leer los turnos; no escribe nada', async () => {
    hasOpenShift = true;

    const error = await rejectionOf(deleteStoreService(FLAG_STORE_ID, OWNER_ID));

    expect(error).toBe('errors.store.hasOpenCashShifts');
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_FOR_UPDATE, 'store.findUnique', 'order.count', 'cashShift.findFirst']);
  });

  it('sin turnos: cierra y devuelve el efectivo que queda en las cajas y los pagos pendientes (no bloquean)', async () => {
    leftRegisters = [
      { id: REGISTER_ID, name: 'Caja 1', lastClosedCash: new Prisma.Decimal(500), branch: { id: BRANCH_ID, name: 'Principal' } },
    ];
    leftPaymentIds = ['payment-1', 'payment-2'];

    const result = await deleteStoreService(FLAG_STORE_ID, OWNER_ID);

    expect(result.cashLeftInRegisters).toEqual([
      { registerId: REGISTER_ID, registerName: 'Caja 1', branchId: BRANCH_ID, branchName: 'Principal', amount: 500 },
    ]);
    expect(result.pendingSupplierPaymentIds).toEqual(['payment-1', 'payment-2']);
    expect(calls).toContain('store.updateMany');
  });

  it('sin la bandera de cajas: no lee turnos ni cajas y el resultado no trae los campos de caja', async () => {
    hasOpenShift = true;
    leftPaymentIds = ['payment-1'];

    const result = await deleteStoreService(STORE_ID, OWNER_ID);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_FOR_UPDATE,
      'store.findUnique',
      'order.count',
      'store.findUnique',
      'productBatch.findMany',
      'batchAdjustment.findMany',
      'store.findUnique',
      'store.updateMany',
      'branch.updateMany',
      'storeEmployee.updateMany',
      'storeInvitation.updateMany',
    ]);
    expect(Object.keys(result).sort()).toEqual(['name', 'subdomain', 'unresolvedBatchItems']);
  });
});

describe('cierre automático de tiendas abandonadas: orden de bloqueos', () => {
  beforeEach(() => {
    markTransactions = true;
  });

  it('una transacción por turno (SET LOCAL → tienda KEY SHARE → caja → turno → cierre) y DESPUÉS la de la tienda FOR UPDATE, que relee los turnos', async () => {
    const result = await forceCloseAbandonedStoresService();

    expect(calls).toEqual([...ONE_SHIFT_CLOSE_TRANSACTION, '--tx-begin--', ...CRON_STORE_TRANSACTION, '--tx-end--']);
    expect(result).toEqual({ closedCount: 1, closedSubdomains: ['tienda'] });
    // The shifts are listed with the global client, before any transaction.
    expect(outside.indexOf('cashShift.findMany')).toBeGreaterThanOrEqual(0);
    expect(outside.indexOf('cashShift.findMany')).toBeLessThan(outside.indexOf('--tx-done--'));
  });

  it('el cierre de cada turno termina (commit) antes de que la tienda tome FOR UPDATE: nadie con la tienda FOR UPDATE espera una caja ni un turno', async () => {
    await forceCloseAbandonedStoresService();

    expect(calls.indexOf('--tx-end--')).toBeLessThan(calls.indexOf(STORE_FOR_UPDATE));
    // Inside the store's own transaction there is no register or shift lock.
    const storeTransaction = calls.slice(calls.indexOf(STORE_FOR_UPDATE));
    expect(storeTransaction.some((call) => call.startsWith('$queryRaw'))).toBe(false);
  });

  it('avisa SHIFT_AUTO_CLOSED con AUTO_STORE_CLOSED, el dueño como actor y el cajero del turno', async () => {
    await forceCloseAbandonedStoresService();

    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({
      kind: 'SHIFT_AUTO_CLOSED',
      storeId: FLAG_STORE_ID,
      actorUserId: OWNER_ID,
      shiftId: SHIFT_ID,
      closeKind: 'AUTO_STORE_CLOSED',
      cashierUserId: EMPLOYEE_USER_ID,
      closingExpectedCash: 1500,
    });
  });

  it('anota el efectivo y los pagos pendientes en la metadata del STORE_DELETED', async () => {
    leftRegisters = [
      { id: REGISTER_ID, name: 'Caja 1', lastClosedCash: new Prisma.Decimal(1500), branch: { id: BRANCH_ID, name: 'Principal' } },
    ];
    leftPaymentIds = ['payment-1'];

    await forceCloseAbandonedStoresService();

    expect(activityLogs).toHaveLength(1);
    expect(activityLogs[0].metadata).toEqual({
      cashLeftInRegisters: [
        { registerId: REGISTER_ID, registerName: 'Caja 1', branchId: BRANCH_ID, branchName: 'Principal', amount: 1500 },
      ],
      pendingSupplierPaymentIds: ['payment-1'],
    });
  });

  it('sin turnos abiertos: ninguna transacción por turno, solo la de la tienda', async () => {
    listedShifts = false;

    await forceCloseAbandonedStoresService();

    expect(calls).toEqual(['--tx-begin--', ...CRON_STORE_TRANSACTION, '--tx-end--']);
    expect(notified).toEqual([]);
  });

  it('un turno quedó abierto al releer adentro (lo abrieron mientras tanto): esa tienda NO se cierra en esta corrida', async () => {
    hasOpenShift = true; // the re-read inside the store's transaction still finds one

    const result = await forceCloseAbandonedStoresService();

    expect(result).toEqual({ closedCount: 0, closedSubdomains: [] });
    expect(calls).not.toContain('store.updateMany');
    expect(calls.slice(calls.indexOf(STORE_FOR_UPDATE))).toEqual([STORE_FOR_UPDATE, 'store.findUnique', 'cashShift.findFirst', '--tx-end--']);
    expect(activityLogs).toEqual([]);
  });

  it('un cierre de turno que falla: se registra y no tira; como queda un turno abierto, la tienda espera a la próxima corrida', async () => {
    shiftCloseFails = true;
    hasOpenShift = true;
    const logged: unknown[][] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => {
      logged.push(args);
    };

    try {
      const result = await forceCloseAbandonedStoresService();

      expect(result.closedCount).toBe(0);
      expect(logged.some((args) => String(args[0]).includes('autoCloseStoreCashShiftsService'))).toBe(true);
      expect(calls).not.toContain('store.updateMany');
      expect(notified).toEqual([]);
    } finally {
      console.error = original;
    }
  });

  it('la lectura de turnos falla: se registra, no tira, y la transacción de la tienda sigue (relee adentro)', async () => {
    listShiftsFails = true;
    const original = console.error;
    console.error = () => {};

    try {
      const result = await forceCloseAbandonedStoresService();

      expect(result.closedCount).toBe(1);
      expect(calls).toEqual(['--tx-begin--', ...CRON_STORE_TRANSACTION, '--tx-end--']);
    } finally {
      console.error = original;
    }
  });

  it('una tienda fuera de la bandera de cajas: no lista turnos, no cierra ninguno y cierra como antes, sin lecturas de caja', async () => {
    abandonedStoreId = STORE_ID;
    hasOpenShift = true; // would block a store inside the flag

    const result = await forceCloseAbandonedStoresService();

    expect(result).toEqual({ closedCount: 1, closedSubdomains: ['tienda'] });
    expect(outside).not.toContain('cashShift.findMany');
    expect(calls).toEqual([
      '--tx-begin--',
      LOCK_TIMEOUT,
      STORE_FOR_UPDATE,
      'store.findUnique',
      'productBatch.findMany',
      'batchAdjustment.findMany',
      'order.findMany',
      'store.findUnique',
      'store.updateMany',
      'branch.updateMany',
      'storeEmployee.updateMany',
      'storeInvitation.updateMany',
      '--tx-end--',
    ]);
    expect(notified).toEqual([]);
  });
});

describe('ninguna consulta de sucursal ni de tienda toma caja, turno o pago FOR UPDATE (spec §4.0)', () => {
  it('FOR UPDATE solo sobre stores y branches; sobre cajas, turnos y pagos nunca', async () => {
    mainBranchId = BRANCH_ID;
    await deleteBranchService(BRANCH_2_ID, FLAG_STORE_ID, OWNER_ID);
    await transferMainAndDeleteBranchService(BRANCH_ID, BRANCH_2_ID, FLAG_STORE_ID, OWNER_ID);
    await deleteStoreService(FLAG_STORE_ID, OWNER_ID);
    await forceCloseAbandonedStoresService();

    const locks = calls.filter((call) => call.startsWith('$queryRaw') || call.startsWith('$executeRaw'));
    expect(locks.length).toBeGreaterThan(0);
    for (const call of locks.filter((entry) => entry.includes('FOR UPDATE'))) {
      expect(/"stores"|"branches"/.test(call)).toBe(true);
    }
    for (const call of locks.filter((entry) => /cash_registers|cash_shifts|cash_supplier_payments/.test(entry))) {
      expect(call.includes('FOR UPDATE')).toBe(false);
    }
  });
});
