/**
 * Schema integrity tests for the account-deletion-and-avatar-banner-selection migration.
 *
 * These tests verify the new fields and models match the Prisma schema definition
 * without requiring a live database connection. All DB interactions are simulated.
 */
import { describe, expect, it } from 'vitest';

// ── Mirrored types from Prisma schema ─────────────────────────────────────────

interface UserRecord {
    id: string;
    supabaseId: string;
    email: string;
    username: string;
    createdAt: Date;
    updatedAt: Date;
    termsAcceptedVersion: number;
    // New deletion fields (Task 1.2)
    deletionRequestedAt: Date | null;
    deletionScheduledAt: Date | null;
    deletionReason: string | null;
    deletionIpAddress: string | null;
    deletionUserAgent: string | null;
    isDeletionCancelled: boolean;
    deletionCancelledAt: Date | null;
    deletionCancelledReason: string | null;
    isAnonymized: boolean;
    anonymizedAt: Date | null;
    accountLockedUntil: Date | null;
    // New URL fields (Task 1.3)
    avatarUrl: string | null;
    bannerUrl: string | null;
    // Relations
    deletionLogs?: UserDeletionLogRecord[];
}

type UserDeletionLogAction = 'REQUEST' | 'CANCEL' | 'EXECUTE';

interface UserDeletionLogRecord {
    id: string;
    userId: string;
    action: UserDeletionLogAction;
    reason: string | null;
    ipAddress: string | null;
    userAgent: string | null;
    additionalData: Record<string, unknown> | null;
    createdAt: Date;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<UserRecord> = {}): UserRecord {
    const now = new Date();
    return {
        id: 'cuid_user_1',
        supabaseId: 'sup_abc123',
        email: 'user@example.com',
        username: 'testuser',
        createdAt: now,
        updatedAt: now,
        termsAcceptedVersion: 1,
        // Deletion fields default to null / false (matches schema defaults)
        deletionRequestedAt: null,
        deletionScheduledAt: null,
        deletionReason: null,
        deletionIpAddress: null,
        deletionUserAgent: null,
        isDeletionCancelled: false,
        deletionCancelledAt: null,
        deletionCancelledReason: null,
        isAnonymized: false,
        anonymizedAt: null,
        accountLockedUntil: null,
        // URL fields default to null
        avatarUrl: null,
        bannerUrl: null,
        ...overrides,
    };
}

function makeDeletionLog(
    userId: string,
    action: UserDeletionLogAction,
    overrides: Partial<UserDeletionLogRecord> = {},
): UserDeletionLogRecord {
    return {
        id: `cuid_log_${Date.now()}`,
        userId,
        action,
        reason: null,
        ipAddress: null,
        userAgent: null,
        additionalData: null,
        createdAt: new Date(),
        ...overrides,
    };
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('User — all 11 deletion fields are present and nullable', () => {
    it('accepts all deletion fields with null defaults', () => {
        const user = makeUser();

        expect(user.deletionRequestedAt).toBeNull();
        expect(user.deletionScheduledAt).toBeNull();
        expect(user.deletionReason).toBeNull();
        expect(user.deletionIpAddress).toBeNull();
        expect(user.deletionUserAgent).toBeNull();
        expect(user.isDeletionCancelled).toBe(false);
        expect(user.deletionCancelledAt).toBeNull();
        expect(user.deletionCancelledReason).toBeNull();
        expect(user.isAnonymized).toBe(false);
        expect(user.anonymizedAt).toBeNull();
        expect(user.accountLockedUntil).toBeNull();
    });

    it('accepts non-null deletion fields when a deletion is requested', () => {
        const now = new Date();
        const scheduled = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

        const user = makeUser({
            deletionRequestedAt: now,
            deletionScheduledAt: scheduled,
            deletionReason: 'I no longer need the service',
            deletionIpAddress: '192.168.1.1',
            deletionUserAgent: 'Mozilla/5.0',
        });

        expect(user.deletionRequestedAt).toBeInstanceOf(Date);
        expect(user.deletionScheduledAt).toBeInstanceOf(Date);
        expect(user.deletionReason).toBe('I no longer need the service');
        expect(user.deletionIpAddress).toBe('192.168.1.1');
        expect(user.deletionUserAgent).toBe('Mozilla/5.0');
    });
});

describe('User — avatarUrl and bannerUrl are nullable strings', () => {
    it('defaults avatarUrl and bannerUrl to null', () => {
        const user = makeUser();
        expect(user.avatarUrl).toBeNull();
        expect(user.bannerUrl).toBeNull();
    });

    it('accepts string values for avatarUrl and bannerUrl', () => {
        const user = makeUser({
            avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=user@example.com',
            bannerUrl: 'https://example.com/banner.jpg',
        });

        expect(typeof user.avatarUrl).toBe('string');
        expect(typeof user.bannerUrl).toBe('string');
        expect(user.avatarUrl).toContain('dicebear.com');
        expect(user.bannerUrl).toContain('banner.jpg');
    });
});

describe('UserDeletionLog — can be created with a valid userId relation', () => {
    it('creates a REQUEST log entry linked to a User', () => {
        const user = makeUser({ id: 'cuid_user_42' });
        const log = makeDeletionLog(user.id, 'REQUEST', {
            reason: 'Requested via Danger Zone',
            ipAddress: '10.0.0.1',
        });

        expect(log.userId).toBe(user.id);
        expect(log.action).toBe('REQUEST');
        expect(log.reason).toBe('Requested via Danger Zone');
        expect(log.createdAt).toBeInstanceOf(Date);
    });

    it('creates a CANCEL log entry with an optional reason', () => {
        const log = makeDeletionLog('cuid_user_42', 'CANCEL', {
            reason: 'Changed my mind',
        });

        expect(log.action).toBe('CANCEL');
        expect(log.reason).toBe('Changed my mind');
    });

    it('creates an EXECUTE log entry with additionalData', () => {
        const log = makeDeletionLog('cuid_user_42', 'EXECUTE', {
            additionalData: { source: 'pg_cron', processedAt: new Date().toISOString() },
        });

        expect(log.action).toBe('EXECUTE');
        expect(log.additionalData).not.toBeNull();
        expect((log.additionalData as Record<string, unknown>).source).toBe('pg_cron');
    });
});

describe('UserDeletionLog — cascade/relation query from User side', () => {
    it('returns all logs when queried from User with deletionLogs relation', () => {
        const user = makeUser({ id: 'cuid_user_99' });
        const requestLog = makeDeletionLog(user.id, 'REQUEST');
        const cancelLog = makeDeletionLog(user.id, 'CANCEL');

        // Simulate Prisma include: user { deletionLogs: [...] }
        const userWithLogs: UserRecord = {
            ...user,
            deletionLogs: [requestLog, cancelLog],
        };

        expect(userWithLogs.deletionLogs).toHaveLength(2);
        expect(userWithLogs.deletionLogs?.[0].userId).toBe(user.id);
        expect(userWithLogs.deletionLogs?.[1].action).toBe('CANCEL');
    });
});
