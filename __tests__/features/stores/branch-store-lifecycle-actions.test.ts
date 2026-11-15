/**
 * Acciones de sucursal y tienda de la etapa 14b (cajas spec §4.12; tasks.md etapa 14b)
 *
 * - deleteStoreAction: la metadata del STORE_DELETED suma el efectivo que queda en las cajas y los
 *   pagos pendientes (Q3); sin nada, no manda metadata; los lotes sin resolver siguen yendo.
 * - deleteBranchAction y transferMainAndDeleteBranchAction: revalidan la pantalla de Cajas
 *   (patrón de ruta + 'page') porque ahora archivan cajas.
 * - getBranchCashBlockersAction: pide 'can_manage_branches', rechaza una sucursal de otra tienda y,
 *   sin acceso, no lee nada.
 *
 * Servicios, auth y mail simulados: nada llega a una base.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';

const revalidated: Array<[string, string | undefined]> = [];
mock.module('next/cache', () => ({
  revalidatePath: (path: string, type?: string) => {
    revalidated.push([path, type]);
  },
}));

mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'owner-1', email: 'owner@test.com' } }),
}));
mock.module('@/features/auth/data/findUserById.data', () => ({ findUserByIdData: async () => null }));
mock.module('@/features/global/services/email.service', () => ({ sendEmail: async () => ({}) }));

const logs: Array<Record<string, unknown>> = [];
mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: async (entry: Record<string, unknown>) => {
    logs.push(entry);
  },
}));

let storeResult: Record<string, unknown> = {};
mock.module('@/features/stores/services/delete-store.service', () => ({ deleteStoreService: async () => storeResult }));
let branchServiceError: Error | null = null;
mock.module('@/features/stores/services/delete-branch.service', () => ({
  deleteBranchService: async () => {
    if (branchServiceError) throw branchServiceError;
  },
}));
mock.module('@/features/stores/services/transfer-main-and-delete-branch.service', () => ({
  transferMainAndDeleteBranchService: async () => undefined,
}));

const accessCalls: unknown[][] = [];
let accessDenied = false;
mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async (...args: unknown[]) => {
    accessCalls.push(args);
    if (accessDenied) throw new Error('errors.store.forbidden');
    return { store: { ownerId: 'owner-1', name: 'Tienda' } };
  },
}));

let branchRow: { id: string; storeId: string; name: string } | null = null;
mock.module('@/features/stores/data/get-branch-with-store.data', () => ({ getBranchWithStoreData: async () => branchRow }));

let blockersReads = 0;
mock.module('@/features/cash-registers/data/get-branch-cash-blockers.data', () => ({
  getBranchCashBlockersData: async () => {
    blockersReads++;
    return { hasOpenShifts: true, hasCashInRegisters: false, hasPendingSupplierPayments: true };
  },
}));

const { deleteStoreAction } = await import('@/features/stores/actions/delete-store.action');
const { deleteBranchAction } = await import('@/features/stores/actions/delete-branch.action');
const { transferMainAndDeleteBranchAction } = await import('@/features/stores/actions/transfer-main-and-delete-branch.action');
const { getBranchCashBlockersAction } = await import('@/features/stores/actions/get-branch-cash-blockers.action');
const { CASH_REGISTERS_PREVIEW_STORE_IDS } = await import('@/features/cash-registers/constants/cash-registers-release.constants');

const FLAG_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const NO_UNRESOLVED = { pendingHoldBatchIds: [], pendingAdjustmentIds: [] };

beforeEach(() => {
  revalidated.length = 0;
  logs.length = 0;
  accessCalls.length = 0;
  accessDenied = false;
  branchServiceError = null;
  blockersReads = 0;
  branchRow = { id: 'branch-1', storeId: 'store-1', name: 'Norte' };
  storeResult = { subdomain: 'tienda', name: 'Tienda', unresolvedBatchItems: NO_UNRESOLVED };
});

describe('deleteStoreAction: metadata del STORE_DELETED', () => {
  it('con efectivo en las cajas y pagos pendientes: los anota en la metadata', async () => {
    const cash = [{ registerId: 'r1', registerName: 'Caja 1', branchId: 'b1', branchName: 'Principal', amount: 500 }];
    storeResult = { ...storeResult, cashLeftInRegisters: cash, pendingSupplierPaymentIds: ['p1'] };

    const result = await deleteStoreAction('store-1');

    expect(result.hasError).toBe(false);
    expect(logs).toHaveLength(1);
    expect(logs[0].metadata).toEqual({ cashLeftInRegisters: cash, pendingSupplierPaymentIds: ['p1'] });
  });

  it('los lotes sin resolver y los datos de caja conviven en la misma metadata', async () => {
    storeResult = {
      ...storeResult,
      unresolvedBatchItems: { pendingHoldBatchIds: ['batch-1'], pendingAdjustmentIds: [] },
      pendingSupplierPaymentIds: ['p1'],
    };

    await deleteStoreAction('store-1');

    expect(logs[0].metadata).toEqual({ pendingHoldBatchIds: ['batch-1'], pendingAdjustmentIds: [], pendingSupplierPaymentIds: ['p1'] });
  });

  it('sin nada para anotar (o una tienda sin la bandera, sin campos de caja): no manda metadata', async () => {
    await deleteStoreAction('store-1');
    storeResult = { ...storeResult, cashLeftInRegisters: [], pendingSupplierPaymentIds: [] };
    await deleteStoreAction('store-1');

    expect(logs).toHaveLength(2);
    for (const log of logs) expect('metadata' in log).toBe(false);
  });
});

describe('archivar una sucursal revalida la pantalla de Cajas', () => {
  it('deleteBranchAction: patrón de la pantalla de Cajas con tipo "page"', async () => {
    const result = await deleteBranchAction('branch-1', 'store-1');

    expect(result.hasError).toBe(false);
    expect(revalidated).toContainEqual([CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page']);
  });

  it('transferMainAndDeleteBranchAction: igual', async () => {
    const result = await transferMainAndDeleteBranchAction('branch-1', 'branch-2', 'store-1');

    expect(result.hasError).toBe(false);
    expect(revalidated).toContainEqual([CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page']);
  });

  it('si el servicio rechaza no se revalida nada', async () => {
    branchServiceError = new Error('errors.branch.hasOpenCashShifts');

    const result = await deleteBranchAction('branch-1', 'store-1');

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('errors.branch.hasOpenCashShifts');
    expect(revalidated).toEqual([]);
  });
});

describe('getBranchCashBlockersAction', () => {
  it('pide el permiso can_manage_branches', async () => {
    await getBranchCashBlockersAction('branch-1', FLAG_STORE_ID);

    expect(accessCalls[0]).toEqual([FLAG_STORE_ID, 'owner-1', 'can_manage_branches']);
  });

  it('sin permiso: rechaza y no lee nada de caja', async () => {
    accessDenied = true;

    const result = await getBranchCashBlockersAction('branch-1', FLAG_STORE_ID);

    expect(result.hasError).toBe(true);
    expect(blockersReads).toBe(0);
  });

  it('una sucursal de otra tienda: notFound, sin leer caja', async () => {
    branchRow = { id: 'branch-1', storeId: 'another-store', name: 'Norte' };

    const result = await getBranchCashBlockersAction('branch-1', FLAG_STORE_ID);

    expect(result.hasError).toBe(true);
    expect(blockersReads).toBe(0);
  });

  it('tienda con la bandera: devuelve lo que lee', async () => {
    branchRow = { id: 'branch-1', storeId: FLAG_STORE_ID, name: 'Norte' };

    const result = await getBranchCashBlockersAction('branch-1', FLAG_STORE_ID);

    expect(result.hasError).toBe(false);
    expect(result.payload).toEqual({ hasOpenShifts: true, hasCashInRegisters: false, hasPendingSupplierPayments: true });
  });

  it('tienda sin la bandera: nada bloquea y no se lee nada', async () => {
    const result = await getBranchCashBlockersAction('branch-1', 'store-1');

    expect(result.payload).toEqual({ hasOpenShifts: false, hasCashInRegisters: false, hasPendingSupplierPayments: false });
    expect(blockersReads).toBe(0);
  });
});
