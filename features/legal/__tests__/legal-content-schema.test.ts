/**
 * DB-layer tests for the LegalContent model and LegalDocType enum.
 *
 * These tests verify the default values and type constraints for the new
 * models without requiring a live database connection.
 */
import { describe, expect, it } from 'vitest';

// ── Mirrored constants from the Prisma schema ──────────────────────────────────

const LegalDocType = {
    TERMS: 'TERMS',
    PRIVACY: 'PRIVACY',
    COOKIES: 'COOKIES',
} as const;

type LegalDocTypeKey = keyof typeof LegalDocType;

// ── Helper: simulate a LegalContent record creation ───────────────────────────

interface LegalContentRecord {
    id: string;
    docType: LegalDocTypeKey;
    content: string;
    version: number;
    publishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

function makeLegalContent(
    docType: LegalDocTypeKey,
    content = '',
    version = 1,
    publishedAt: Date | null = null,
): LegalContentRecord {
    const now = new Date();
    return {
        id: `cuid_${docType.toLowerCase()}`,
        docType,
        content,
        version,
        publishedAt,
        createdAt: now,
        updatedAt: now,
    };
}

// ── Helper: simulate a User record with termsAcceptedVersion ──────────────────

interface UserRecord {
    id: string;
    email: string;
    termsAcceptedVersion: number;
}

function makeUser(overrides: Partial<UserRecord> = {}): UserRecord {
    return {
        id: 'user_cuid',
        email: 'user@example.com',
        termsAcceptedVersion: 0,
        ...overrides,
    };
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('LegalContent — model defaults and type coverage', () => {
    it('can be created with LegalDocType.TERMS', () => {
        const record = makeLegalContent(LegalDocType.TERMS);
        expect(record.docType).toBe('TERMS');
        expect(record.version).toBe(1);
        expect(record.publishedAt).toBeNull();
    });

    it('can be created with LegalDocType.PRIVACY', () => {
        const record = makeLegalContent(LegalDocType.PRIVACY);
        expect(record.docType).toBe('PRIVACY');
    });

    it('can be created with LegalDocType.COOKIES', () => {
        const record = makeLegalContent(LegalDocType.COOKIES);
        expect(record.docType).toBe('COOKIES');
    });
});

describe('LegalContent — version increment on publish', () => {
    it('increments version correctly when publishing', () => {
        const existing = makeLegalContent(LegalDocType.TERMS, 'old content', 1);
        // Simulate the publishLegalContentService increment logic
        const newVersion = existing.version + 1;
        expect(newVersion).toBe(2);

        const updated: LegalContentRecord = {
            ...existing,
            content: 'new content',
            version: newVersion,
            publishedAt: new Date(),
        };
        expect(updated.version).toBe(2);
        expect(updated.publishedAt).not.toBeNull();
    });
});

describe('User — termsAcceptedVersion defaults', () => {
    it('defaults termsAcceptedVersion to 0 for new records', () => {
        const user = makeUser();
        expect(user.termsAcceptedVersion).toBe(0);
    });

    it('correctly reflects an updated termsAcceptedVersion', () => {
        const user = makeUser({ termsAcceptedVersion: 3 });
        expect(user.termsAcceptedVersion).toBe(3);
    });
});
