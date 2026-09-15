/**
 * StoreLegalContent DB Integration Tests — Task Group 8.3
 *
 * Critical gap: verifies the "merchant publishes T&C → buyer sees it" flow
 * using the actual Prisma client and test database, not pure-function simulations.
 *
 * Tests:
 *   1. getStoreLegalContentData returns null when no published record exists for the store
 *   2. After upsertStoreLegalContentData with a publishedAt date, getStoreLegalContentData
 *      returns the content (end-to-end merchant publish → buyer checkout flow)
 *   3. A second upsert increments version and updates content; getStoreLegalContentData
 *      returns the latest version
 */
import { StoreLegalDocType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import {
    getStoreLegalContentData,
    upsertStoreLegalContentData,
} from '@/features/stores/data';
import { prisma } from '@/lib/prisma';

// ── Unique fixture identifiers ────────────────────────────────────────────────

const TEST_EMAIL = 'store-legal-content-integ@test.com';
const TEST_SUBDOMAIN = 'store-legal-content-integ';

let storeId: string;

// ── Setup ─────────────────────────────────────────────────────────────────────

beforeAll(async () => {
    // Clean up any leftovers from a previous run
    await prisma.storeLegalContent.deleteMany({ where: { store: { subdomain: TEST_SUBDOMAIN } } });
    await prisma.store.deleteMany({ where: { subdomain: TEST_SUBDOMAIN } });
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });

    // Seed minimal user + store
    const user = await prisma.user.create({
        data: {
            email: TEST_EMAIL,
            username: 'storelegalcontentinteg',
            supabaseId: 'supabase-store-legal-integ',
        },
    });

    const store = await prisma.store.create({
        data: {
            name: 'Store Legal Content Integration Store',
            subdomain: TEST_SUBDOMAIN,
            ownerId: user.id,
        },
    });
    storeId = store.id;
});

afterAll(async () => {
    await prisma.storeLegalContent.deleteMany({ where: { store: { subdomain: TEST_SUBDOMAIN } } });
    await prisma.store.deleteMany({ where: { subdomain: TEST_SUBDOMAIN } });
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getStoreLegalContentData — real DB integration', () => {
    it('returns null when no published StoreLegalContent record exists for the store', async () => {
        // Store has no T&C record at all — buyer sees null at checkout
        const result = await getStoreLegalContentData(storeId, StoreLegalDocType.SALES_TERMS);

        expect(result).toBeNull();
    });

    it('returns published content after merchant publishes T&C (upsert → get end-to-end)', async () => {
        // Merchant publishes T&C
        await upsertStoreLegalContentData({
            storeId,
            docType: StoreLegalDocType.SALES_TERMS,
            content: 'Estos son nuestros términos de venta.',
            version: 1,
            publishedAt: new Date(),
        });

        // Buyer's checkout page fetches the published content
        const result = await getStoreLegalContentData(storeId, StoreLegalDocType.SALES_TERMS);

        expect(result).not.toBeNull();
        expect(result!.content).toBe('Estos son nuestros términos de venta.');
        expect(result!.version).toBe(1);
        expect(result!.publishedAt).not.toBeNull();
    });

    it('reflects updated content and incremented version after a second publish', async () => {
        // Merchant updates and re-publishes T&C (already published once from previous test)
        await upsertStoreLegalContentData({
            storeId,
            docType: StoreLegalDocType.SALES_TERMS,
            content: 'Términos actualizados: versión 2.',
            version: 2,
            publishedAt: new Date(),
        });

        // Buyer sees the latest published version
        const result = await getStoreLegalContentData(storeId, StoreLegalDocType.SALES_TERMS);

        expect(result).not.toBeNull();
        expect(result!.content).toBe('Términos actualizados: versión 2.');
        expect(result!.version).toBe(2);

        // Only one record should exist due to the upsert (unique on storeId + docType)
        const count = await prisma.storeLegalContent.count({ where: { storeId } });
        expect(count).toBe(1);
    });
});
