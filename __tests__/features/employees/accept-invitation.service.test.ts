/**
 * acceptInvitationService — unitarios con `tx` falso (cajas spec §4.12, T27;
 * tasks.md etapa 14a)
 *
 * - Empleado activo → rechazo `alreadyMember` sin `upsert` ni
 *   `acceptStoreInvitationData`, y `cancelPendingStoreInvitationData` llamada
 *   una vez, DESPUÉS de la transacción.
 * - Fila inactiva o sin fila → `upsert` y ninguna cancelación.
 * - Si la cancelación falla, el error que sale sigue siendo `alreadyMember`.
 * - Cualquier otro error de la transacción no cancela la invitación.
 *
 * `prisma.$transaction` está simulada (si no, abriría una transacción contra la
 * base de `.env`). Los bloqueos y las lecturas de afuera se simulan a nivel de
 * las funciones `*.data`; el orden real de las consultas lo cubre
 * `__tests__/features/cash-registers/lock-order/lifecycle-lock-order.test.ts`.
 */

import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

const STORE_ID = 'store-1';
const USER_ID = 'user-1';
const EMAIL = 'invitee@test.com';

/** Ordered log of the interesting events. */
let events: string[] = [];

let invitation: Record<string, unknown>;
/** What `lockStoreEmployeeByUserForCashData` answers. */
let existing: { id: string; isActive: boolean } | null = null;
/** Makes `insertStoreEmployeeData` throw (to simulate another error inside the transaction). */
let insertError: Error | null = null;
/** Makes `lockEmployeeAcceptanceAdvisoryData` throw (e.g. lock timeout). */
let advisoryError: Error | null = null;
/** Makes `cancelPendingStoreInvitationData` throw. */
let cancelError: Error | null = null;

const insertStoreEmployeeData = mock(async (_payload: unknown, _tx?: unknown) => {
  events.push('insert');
  if (insertError) throw insertError;
  return { id: 'employee-new', userId: USER_ID };
});
const acceptStoreInvitationData = mock(async (_id: string, _tx?: unknown) => {
  events.push('accept');
  return { id: 'invitation-1' };
});
const cancelPendingStoreInvitationData = mock(async (_id: string) => {
  events.push('cancel');
  if (cancelError) throw cancelError;
  return 1;
});

mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      events.push('tx:begin');
      const fakeTx = { $executeRaw: async () => 1, $queryRaw: async () => [] };
      try {
        return await fn(fakeTx);
      } finally {
        events.push('tx:end');
      }
    },
  },
}));
mock.module('@/features/cash-registers/data/cash-locks.data', () => ({
  lockStoreForCashData: async () => {
    events.push('lock:store');
  },
  lockEmployeeAcceptanceAdvisoryData: async () => {
    events.push('lock:advisory');
    if (advisoryError) throw advisoryError;
  },
  lockStoreEmployeeByUserForCashData: async () => {
    events.push('lock:employee');
    return existing;
  },
}));
mock.module('@/features/employees/data/get-store-invitation-by-token.data', () => ({
  getStoreInvitationByTokenData: async () => invitation,
}));
mock.module('@/features/employees/data/insert-store-employee.data', () => ({ insertStoreEmployeeData }));
mock.module('@/features/employees/data/update-store-invitation.data', () => ({
  acceptStoreInvitationData,
  cancelPendingStoreInvitationData,
  cancelStoreInvitationData: async () => ({}),
  cancelPendingInvitationsByUserData: async () => undefined,
  resendStoreInvitationData: async () => ({}),
}));
mock.module('@/features/employees/data/get-user-basic-info.data', () => ({
  getUserBasicInfoData: async () => ({ id: USER_ID, email: EMAIL, displayName: 'Persona', username: 'persona' }),
}));
mock.module('@/features/stores/data/is-store-owner-pending-deletion.data', () => ({
  isStoreOwnerPendingDeletionData: async () => false,
}));
mock.module('@/features/notifications/data/create-notification.data', () => ({
  createNotificationData: async () => undefined,
}));
mock.module('@/features/global/data/insert-activity-log.data', () => ({ insertActivityLog: async () => ({}) }));
mock.module('@/features/global/services/email.service', () => ({ sendEmail: async () => ({}) }));

const { acceptInvitationService } = await import('@/features/employees/services/invitation-acceptance.service');

beforeEach(() => {
  events = [];
  existing = null;
  insertError = null;
  advisoryError = null;
  cancelError = null;
  invitation = {
    id: 'invitation-1',
    storeId: STORE_ID,
    email: EMAIL,
    role: 'EMPLOYEE',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 86_400_000),
    store: { ownerId: 'owner-1', name: 'Tienda', subdomain: 'tienda' },
    can_create_orders: true,
    can_operate_cash_register: true,
  };
  insertStoreEmployeeData.mockClear();
  acceptStoreInvitationData.mockClear();
  cancelPendingStoreInvitationData.mockClear();
});

async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

describe('empleado activo (T27)', () => {
  beforeEach(() => {
    existing = { id: 'employee-1', isActive: true };
  });

  it('rechaza con alreadyMember, sin upsert ni invitación ACCEPTED', async () => {
    const error = await rejectionOf(acceptInvitationService('token-1', USER_ID, EMAIL));

    expect(error).toBe('errors.employees.alreadyMember');
    expect(insertStoreEmployeeData).not.toHaveBeenCalled();
    expect(acceptStoreInvitationData).not.toHaveBeenCalled();
  });

  it('cancela la invitación una vez, con su id, DESPUÉS de que la transacción terminó', async () => {
    await rejectionOf(acceptInvitationService('token-1', USER_ID, EMAIL));

    expect(cancelPendingStoreInvitationData).toHaveBeenCalledTimes(1);
    expect(cancelPendingStoreInvitationData).toHaveBeenCalledWith('invitation-1');
    expect(events).toEqual(['tx:begin', 'lock:store', 'lock:advisory', 'lock:employee', 'tx:end', 'cancel']);
  });

  it('si la cancelación falla, el error que sale sigue siendo alreadyMember (y se registra con console.error)', async () => {
    cancelError = new Error('db down');
    const consoleError = spyOn(console, 'error').mockImplementation(() => {});

    const error = await rejectionOf(acceptInvitationService('token-1', USER_ID, EMAIL));

    expect(error).toBe('errors.employees.alreadyMember');
    expect(cancelPendingStoreInvitationData).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

describe('fila inactiva o sin fila', () => {
  it('fila inactiva: upsert con los permisos de la invitación, invitación ACCEPTED y ninguna cancelación', async () => {
    existing = { id: 'employee-1', isActive: false };

    const employee = await acceptInvitationService('token-1', USER_ID, EMAIL);

    expect(employee).toMatchObject({ id: 'employee-new' });
    expect(insertStoreEmployeeData).toHaveBeenCalledTimes(1);
    expect(insertStoreEmployeeData.mock.calls[0][0]).toMatchObject({
      storeId: STORE_ID,
      userId: USER_ID,
      role: 'EMPLOYEE',
      can_create_orders: true,
      can_operate_cash_register: true,
    });
    expect(acceptStoreInvitationData).toHaveBeenCalledTimes(1);
    expect(cancelPendingStoreInvitationData).not.toHaveBeenCalled();
  });

  it('sin fila: igual, y el upsert y la invitación van con el mismo tx que los bloqueos', async () => {
    existing = null;

    await acceptInvitationService('token-1', USER_ID, EMAIL);

    expect(insertStoreEmployeeData).toHaveBeenCalledTimes(1);
    expect(insertStoreEmployeeData.mock.calls[0][1]).toBeDefined(); // tx passed
    expect(acceptStoreInvitationData.mock.calls[0][1]).toBeDefined(); // tx passed
    expect(cancelPendingStoreInvitationData).not.toHaveBeenCalled();
    expect(events.slice(0, 5)).toEqual(['tx:begin', 'lock:store', 'lock:advisory', 'lock:employee', 'insert']);
    expect(events.indexOf('accept')).toBeGreaterThan(events.indexOf('insert'));
  });
});

describe('otros errores de la transacción no cancelan la invitación', () => {
  it('error al insertar: sale el mismo error y no se cancela', async () => {
    insertError = new Error('boom');

    const error = await rejectionOf(acceptInvitationService('token-1', USER_ID, EMAIL));

    expect(error).toBe('boom');
    expect(acceptStoreInvitationData).not.toHaveBeenCalled();
    expect(cancelPendingStoreInvitationData).not.toHaveBeenCalled();
  });

  it('error en un bloqueo (por ejemplo, tiempo de espera vencido): sale el mismo error y no se cancela', async () => {
    advisoryError = new Error('canceling statement due to lock timeout');

    const error = await rejectionOf(acceptInvitationService('token-1', USER_ID, EMAIL));

    expect(error).toBe('canceling statement due to lock timeout');
    expect(insertStoreEmployeeData).not.toHaveBeenCalled();
    expect(cancelPendingStoreInvitationData).not.toHaveBeenCalled();
  });
});

describe('las validaciones de antes no abren transacción ni cancelan', () => {
  it.each([
    ['ya procesada', { status: 'ACCEPTED' }, 'errors.employees.invitationAlreadyProcessed'],
    ['vencida', { expiresAt: new Date(Date.now() - 1000) }, 'errors.employees.invitationExpired'],
    ['el dueño de la tienda', { store: { ownerId: USER_ID, name: 'T', subdomain: 't' } }, 'errors.employees.cannotInviteSelf'],
  ])('invitación %s', async (_label, patch, expected) => {
    invitation = { ...invitation, ...patch };

    const error = await rejectionOf(acceptInvitationService('token-1', USER_ID, EMAIL));

    expect(error).toBe(expected);
    expect(events).toEqual([]);
    expect(cancelPendingStoreInvitationData).not.toHaveBeenCalled();
  });

  it('mail distinto al de la invitación: emailMismatch', async () => {
    const error = await rejectionOf(acceptInvitationService('token-1', USER_ID, 'otro@test.com'));

    expect(error).toBe('errors.employees.emailMismatch');
    expect(events).toEqual([]);
  });
});
