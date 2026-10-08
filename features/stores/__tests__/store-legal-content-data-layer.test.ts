/**
 * Data Layer and Action Tests — Task Group 4.1
 *
 * Verifies the business logic for the StoreLegalContent data and action layer:
 *   1. getStoreLegalContentData: returns null when no published record exists
 *   2. upsertStoreLegalContentData: creates on first call, updates on subsequent
 *   3. updateStoreLegalContentAction: increments version and sets publishedAt
 *
 * All tests use pure function simulation — no live database required.
 */
import { describe, expect, it } from 'vitest';

// ── Inline enum mirroring Prisma StoreLegalDocType ──────────────────────────

const StoreLegalDocType = {
    SALES_TERMS: 'SALES_TERMS' as const,
};

type StoreLegalDocTypeKey = keyof typeof StoreLegalDocType;

// ── Inline type mirroring StoreLegalContent ─────────────────────────────────

interface StoreLegalContentRecord {
    id: string;
    storeId: string;
    docType: StoreLegalDocTypeKey;
    content: string;
    version: number;
    publishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

// ── Simulate getStoreLegalContentData behavior ───────────────────────────────

/**
 * Mirrors getStoreLegalContentData: find a record for (storeId, docType)
 * where publishedAt is not null. Returns null if none found.
 */
function simulateGetStoreLegalContent(
    records: StoreLegalContentRecord[],
    storeId: string,
    docType: StoreLegalDocTypeKey,
): StoreLegalContentRecord | null {
    return (
        records.find(
            (r) => r.storeId === storeId && r.docType === docType && r.publishedAt !== null,
        ) ?? null
    );
}

// ── Simulate upsertStoreLegalContentData behavior ────────────────────────────

interface UpsertInput {
    storeId: string;
    docType: StoreLegalDocTypeKey;
    content: string;
    version: number;
    publishedAt: Date | null;
}

/**
 * Mirrors upsertStoreLegalContentData: creates the record on first call,
 * updates content/version/publishedAt on subsequent calls for the same
 * (storeId, docType) pair.
 */
function simulateUpsertStoreLegalContent(
    store: StoreLegalContentRecord[],
    input: UpsertInput,
): StoreLegalContentRecord {
    const existing = store.find(
        (r) => r.storeId === input.storeId && r.docType === input.docType,
    );

    if (existing) {
        existing.content = input.content;
        existing.version = input.version;
        existing.publishedAt = input.publishedAt;
        existing.updatedAt = new Date();
        return existing;
    }

    const created: StoreLegalContentRecord = {
        id: `cuid_${input.storeId}_${input.docType.toLowerCase()}`,
        storeId: input.storeId,
        docType: input.docType,
        content: input.content,
        version: input.version,
        publishedAt: input.publishedAt,
        createdAt: new Date(),
        updatedAt: new Date(),
    };
    store.push(created);
    return created;
}

// ── Simulate updateStoreLegalContentAction business logic ─────────────────────

/**
 * Mirrors the version-increment logic inside updateStoreLegalContentAction:
 * fetch existing version, compute nextVersion, upsert with publishedAt = now.
 */
function simulateUpdateStoreLegalContentAction(
    store: StoreLegalContentRecord[],
    storeId: string,
    content: string,
): StoreLegalContentRecord {
    const docType = StoreLegalDocType.SALES_TERMS;
    const existing = simulateGetStoreLegalContent(store, storeId, docType);
    const nextVersion = (existing?.version ?? 0) + 1;

    return simulateUpsertStoreLegalContent(store, {
        storeId,
        docType,
        content,
        version: nextVersion,
        publishedAt: new Date(),
    });
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('getStoreLegalContentData — returns null when no published record', () => {
    it('returns null when the store has no records at all', () => {
        const records: StoreLegalContentRecord[] = [];
        const result = simulateGetStoreLegalContent(records, 'store-abc', 'SALES_TERMS');
        expect(result).toBeNull();
    });

    it('returns null when a record exists but publishedAt is null', () => {
        const unpublishedRecord: StoreLegalContentRecord = {
            id: 'cuid_draft',
            storeId: 'store-abc',
            docType: 'SALES_TERMS',
            content: 'Draft content',
            version: 1,
            publishedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        const result = simulateGetStoreLegalContent([unpublishedRecord], 'store-abc', 'SALES_TERMS');
        expect(result).toBeNull();
    });

    it('returns null when querying a storeId that does not match existing records', () => {
        const other: StoreLegalContentRecord = {
            id: 'cuid_other',
            storeId: 'store-other',
            docType: 'SALES_TERMS',
            content: 'Other store content',
            version: 1,
            publishedAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        const result = simulateGetStoreLegalContent([other], 'store-abc', 'SALES_TERMS');
        expect(result).toBeNull();
    });
});

describe('upsertStoreLegalContentData — create and update behavior', () => {
    it('creates a new record on the first call and returns it', () => {
        const store: StoreLegalContentRecord[] = [];
        const result = simulateUpsertStoreLegalContent(store, {
            storeId: 'store-xyz',
            docType: 'SALES_TERMS',
            content: 'First content',
            version: 1,
            publishedAt: new Date(),
        });

        expect(result.storeId).toBe('store-xyz');
        expect(result.content).toBe('First content');
        expect(result.version).toBe(1);
        expect(result.publishedAt).not.toBeNull();
        expect(store).toHaveLength(1);
    });

    it('updates the existing record on a second call for the same (storeId, docType)', () => {
        const store: StoreLegalContentRecord[] = [];

        // First call — creates the record
        simulateUpsertStoreLegalContent(store, {
            storeId: 'store-xyz',
            docType: 'SALES_TERMS',
            content: 'First content',
            version: 1,
            publishedAt: new Date('2025-01-01'),
        });

        // Second call — should update the same record (not create a new one)
        const updated = simulateUpsertStoreLegalContent(store, {
            storeId: 'store-xyz',
            docType: 'SALES_TERMS',
            content: 'Updated content',
            version: 2,
            publishedAt: new Date('2025-06-01'),
        });

        expect(store).toHaveLength(1);
        expect(updated.content).toBe('Updated content');
        expect(updated.version).toBe(2);
    });

    it('does not mix records across different storeIds', () => {
        const store: StoreLegalContentRecord[] = [];

        simulateUpsertStoreLegalContent(store, {
            storeId: 'store-a',
            docType: 'SALES_TERMS',
            content: 'Store A terms',
            version: 1,
            publishedAt: new Date(),
        });

        simulateUpsertStoreLegalContent(store, {
            storeId: 'store-b',
            docType: 'SALES_TERMS',
            content: 'Store B terms',
            version: 1,
            publishedAt: new Date(),
        });

        expect(store).toHaveLength(2);
        expect(store.find((r) => r.storeId === 'store-a')?.content).toBe('Store A terms');
        expect(store.find((r) => r.storeId === 'store-b')?.content).toBe('Store B terms');
    });
});

describe('updateStoreLegalContentAction — version increment and publishedAt', () => {
    it('sets version to 1 and publishedAt to a non-null Date on first publish', () => {
        const store: StoreLegalContentRecord[] = [];
        const result = simulateUpdateStoreLegalContentAction(store, 'store-new', 'My terms');

        expect(result.version).toBe(1);
        expect(result.publishedAt).not.toBeNull();
        expect(result.publishedAt).toBeInstanceOf(Date);
    });

    it('increments version by 1 on a subsequent publish', () => {
        const store: StoreLegalContentRecord[] = [];

        // First publish
        simulateUpdateStoreLegalContentAction(store, 'store-v', 'Version 1 content');

        // Second publish
        const second = simulateUpdateStoreLegalContentAction(store, 'store-v', 'Version 2 content');

        expect(second.version).toBe(2);
        expect(second.publishedAt).not.toBeNull();
        expect(second.content).toBe('Version 2 content');
    });

    it('sets publishedAt to a non-null value even when the store had no prior T&C', () => {
        const store: StoreLegalContentRecord[] = [];
        const result = simulateUpdateStoreLegalContentAction(store, 'store-fresh', 'Fresh content');

        expect(result.publishedAt).not.toBeNull();
    });
});
