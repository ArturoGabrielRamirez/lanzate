/**
 * Branch Data Layer Tests
 *
 * These tests verify the data layer functions for branch management.
 *
 * Tests cover:
 * - createBranchData: correctly inserts a branch
 * - getStoreBranchesData: retrieves branches for a specific store
 * - updateBranchData: updates fields of an existing branch
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import {
    createBranchData,
    getStoreBranchesData,
    updateBranchData,
} from '@/features/stores/data';
import { prisma } from '@/lib/prisma';

// Test data
const testUserEmail = 'branch-test@example.com';
const testSupabaseId = 'branch-test-supabase-id';
const testStoreSubdomain = 'branch-test-store';
let testUserId: string;
let testStoreId: string;

beforeAll(async () => {
    // Clean up
    await prisma.branch.deleteMany({
        where: {
            store: {
                subdomain: testStoreSubdomain,
            },
        },
    });

    await prisma.store.deleteMany({
        where: {
            subdomain: testStoreSubdomain,
        },
    });

    await prisma.user.deleteMany({
        where: {
            email: testUserEmail,
        },
    });

    // Setup test environment
    const user = await prisma.user.create({
        data: {
            email: testUserEmail,
            username: 'branchtester',
            supabaseId: testSupabaseId,
        },
    });
    testUserId = user.id;

    const store = await prisma.store.create({
        data: {
            name: 'Branch Test Store',
            subdomain: testStoreSubdomain,
            ownerId: testUserId,
        },
    });
    testStoreId = store.id;
});

afterAll(async () => {
    // Cleanup
    await prisma.branch.deleteMany({
        where: {
            storeId: testStoreId,
        },
    });

    await prisma.store.deleteMany({
        where: {
            id: testStoreId,
        },
    });

    await prisma.user.deleteMany({
        where: {
            id: testUserId,
        },
    });
});

describe('Branch Data Layer', () => {
    it('should create a branch with correct fields', async () => {
        const branchData = {
            name: 'Main Branch',
            phone: '123456789',
            email: 'main@test.com',
            address: '123 Test St',
            openingHours: {
                monday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
                tuesday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
                wednesday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
                thursday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
                friday: { isOpen: true, openTime: '09:00', closeTime: '18:00' },
                saturday: { isOpen: false, openTime: '00:00', closeTime: '00:00' },
                sunday: { isOpen: false, openTime: '00:00', closeTime: '00:00' },
            },
            isMain: true,
            storeId: testStoreId,
            supportsDelivery: true,
            supportsPickup: true,
            deliveryFlatRate: null,
            deliveryFreeAbove: null,
        };

        const branch = await createBranchData(branchData);

        expect(branch).toBeDefined();
        expect(branch.name).toBe('Main Branch');
        expect(branch.phone).toBe('123456789');
        expect(branch.isMain).toBe(true);
        expect(branch.storeId).toBe(testStoreId);
    });

    it('should retrieve all branches for a store', async () => {
        // Already created one branch in previous test
        const branches = await getStoreBranchesData(testStoreId);

        expect(branches).toBeDefined();
        expect(branches.length).toBeGreaterThanOrEqual(1);
        expect(branches[0].storeId).toBe(testStoreId);
    });

    it('should update branch fields correctly', async () => {
        const branches = await getStoreBranchesData(testStoreId);
        const branchId = branches[0].id;

        const updatedData = {
            name: 'Updated Branch Name',
            phone: '987654321',
            isMain: false,
        };

        const updatedBranch = await updateBranchData(branchId, updatedData);

        expect(updatedBranch).toBeDefined();
        expect(updatedBranch.id).toBe(branchId);
        expect(updatedBranch.name).toBe('Updated Branch Name');
        expect(updatedBranch.phone).toBe('987654321');
        expect(updatedBranch.isMain).toBe(false);
    });
});
