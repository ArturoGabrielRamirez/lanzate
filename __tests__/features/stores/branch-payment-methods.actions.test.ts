/**
 * Branch Payment Methods Server Actions Tests (Task 3.1)
 *
 * Verifies:
 * - getBranchPaymentMethodsAction returns payment methods for an authenticated owner
 * - getBranchPaymentMethodsAction rejects unauthenticated requests
 * - updateBranchPaymentMethodsAction persists changes and revalidates cache
 * - updateBranchPaymentMethodsAction follows the store access rules: owner and employees with
 *   can_manage_branches may change them; others, and everyone on a closed store, may not
 *
 * All external dependencies (requireAuth, the store access lookup, data functions, next/cache) are mocked
 * so tests focus on action-level orchestration logic only.
 */

import { SurchargeType } from '@prisma/client';
import { describe, it, expect, mock, beforeEach } from 'bun:test';


// ---- Mock next/cache before any action imports ----
const mockRevalidatePath = mock(() => {});

mock.module('next/cache', () => ({
    revalidatePath: mockRevalidatePath,
}));

// ---- Mock requireAuth ----
const mockRequireAuth = mock(async () => ({
    authUser: { id: 'supabase-user-id', email: 'owner@test.com' },
    dbUser: { id: 'db-owner-id', email: 'owner@test.com' },
}));

mock.module('@/features/auth/utils', () => ({
    requireAuth: mockRequireAuth,
}));

// ---- Mock the store access lookup: the real guard (requireStoreAccessForAction) runs on top of it ----
// Owner of an enabled, open store by default; each test can change who is asking.
type AccessContext = {
    isOwner: boolean;
    store: { id: string; isEnabled: boolean; deletedAt: Date | null };
    permissions: Record<string, boolean>;
} | null;

const OWNER_CONTEXT: NonNullable<AccessContext> = {
    isOwner: true,
    store: { id: 'store-id', isEnabled: true, deletedAt: null },
    permissions: {},
};

const mockGetStoreAccessContextById = mock(async (): Promise<AccessContext> => OWNER_CONTEXT);

mock.module('@/features/stores/data/get-store-access-context.data', () => ({
    getStoreAccessContextByIdData: mockGetStoreAccessContextById,
    getStoreAccessContextData: mock(async (): Promise<AccessContext> => OWNER_CONTEXT),
}));

// ---- Mock getBranchPaymentMethodsData ----
const mockGetBranchPaymentMethodsData = mock(async () => [
    {
        id: 'pm-1',
        method: 'CASH',
        label: null,
        isEnabled: true,
        surchargeRate: 0,
    },
]);

mock.module('@/features/stores/data/get-branch-payment-methods.data', () => ({
    getBranchPaymentMethodsData: mockGetBranchPaymentMethodsData,
}));

// ---- Mock updateBranchPaymentMethodsData ----
const mockUpdateBranchPaymentMethodsData = mock(async () => [
    {
        id: 'pm-1',
        branchId: 'branch-id',
        method: 'CASH',
        label: null,
        isEnabled: true,
        surchargeRate: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
    },
]);

mock.module('@/features/stores/data/update-branch-payment-methods.data', () => ({
    updateBranchPaymentMethodsData: mockUpdateBranchPaymentMethodsData,
}));

// ---- Tests ----

describe('getBranchPaymentMethodsAction — authenticated owner', () => {
    it('should return payment methods for an authenticated store owner', async () => {
        const { getBranchPaymentMethodsAction } = await import(
            '@/features/stores/actions/get-branch-payment-methods.action'
        );

        const result = await getBranchPaymentMethodsAction('branch-id', 'store-id');

        expect(result.hasError).toBe(false);
        expect(result.payload).toBeDefined();
        expect(Array.isArray(result.payload)).toBe(true);
        expect(result.payload).toHaveLength(1);
        expect(result.payload![0].method).toBe('CASH');
    });
});

describe('getBranchPaymentMethodsAction — unauthenticated request', () => {
    it('should return hasError=true when requireAuth throws (unauthenticated)', async () => {
        // Override requireAuth to throw for this test
        mockRequireAuth.mockImplementationOnce(async () => {
            throw new Error('errors.store.notAuthenticated');
        });

        const { getBranchPaymentMethodsAction } = await import(
            '@/features/stores/actions/get-branch-payment-methods.action'
        );

        const result = await getBranchPaymentMethodsAction('branch-id', 'store-id');

        expect(result.hasError).toBe(true);
        expect(result.payload).toBeNull();
        expect(result.message).toBeTruthy();
    });
});

describe('updateBranchPaymentMethodsAction — persists changes and revalidates cache', () => {
    it('should persist changes and revalidate cache on success', async () => {
        mockRevalidatePath.mockClear();

        const { updateBranchPaymentMethodsAction } = await import(
            '@/features/stores/actions/update-branch-payment-methods.action'
        );

        const result = await updateBranchPaymentMethodsAction({
            branchId: 'branch-id',
            storeId: 'store-id',
            methods: [{ method: 'CASH', isEnabled: true, surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true }],
        });

        expect(result.hasError).toBe(false);
        expect(result.payload).toBeDefined();
        // revalidatePath should have been called at least once
        expect(mockRevalidatePath.mock.calls.length).toBeGreaterThanOrEqual(1);
    });
});

describe('updateBranchPaymentMethodsAction — who may change the payment methods', () => {
    const input = {
        branchId: 'branch-id',
        storeId: 'store-id',
        methods: [{ method: 'CASH' as const, isEnabled: true, surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true }],
    };

    async function runUpdate() {
        const { updateBranchPaymentMethodsAction } = await import(
            '@/features/stores/actions/update-branch-payment-methods.action'
        );
        return updateBranchPaymentMethodsAction(input);
    }

    it('should return hasError=true when the user has no access to the store', async () => {
        mockGetStoreAccessContextById.mockImplementationOnce(async () => null);

        const result = await runUpdate();

        expect(result.hasError).toBe(true);
        expect(result.payload).toBeNull();
        expect(result.message).toBeTruthy();
    });

    it('should return hasError=true for an employee without can_manage_branches', async () => {
        mockGetStoreAccessContextById.mockImplementationOnce(async () => ({
            isOwner: false,
            store: { id: 'store-id', isEnabled: true, deletedAt: null },
            permissions: { can_manage_branches: false },
        }));

        const result = await runUpdate();

        expect(result.hasError).toBe(true);
        expect(result.payload).toBeNull();
    });

    it('should let an employee with can_manage_branches change them', async () => {
        mockGetStoreAccessContextById.mockImplementationOnce(async () => ({
            isOwner: false,
            store: { id: 'store-id', isEnabled: true, deletedAt: null },
            permissions: { can_manage_branches: true },
        }));

        const result = await runUpdate();

        expect(result.hasError).toBe(false);
    });

    it('should return hasError=true when the store is closed, even for the owner', async () => {
        mockGetStoreAccessContextById.mockImplementationOnce(async () => ({
            ...OWNER_CONTEXT,
            store: { id: 'store-id', isEnabled: true, deletedAt: new Date() },
        }));

        const result = await runUpdate();

        expect(result.hasError).toBe(true);
        expect(result.payload).toBeNull();
    });
});
