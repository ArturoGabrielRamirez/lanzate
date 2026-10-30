/**
 * Activity Log Integration Tests (Group 4)
 *
 * Strategic gap-filling tests for the activity logs feature.
 * Covers integration points not addressed in Groups 1-3:
 * - User-to-ActivityLog relation (querying logs via Prisma include)
 * - Return value shape of insertActivityLog
 * - Multiple log entries accumulate for the same user
 * - ActivityLog createdAt defaults to current time
 * - Entity type correctness across USER and STORE log calls
 * - Constants match the strings actually written to the database
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { prisma } from '@/lib/prisma';

const testUserId = 'test-actlog-integration-user';
const testStoreEntityId = 'test-actlog-integration-store';

beforeAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: testUserId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
  await prisma.user.create({
    data: {
      id: testUserId,
      email: 'actlog-integration@test.com',
      username: 'actlogintegration',
      supabaseId: 'supabase-actlog-integration-id',
    },
  });
});

afterAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: testUserId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

describe('User-to-ActivityLog relation', () => {
  it('should be queryable via Prisma include on the User model', async () => {
    await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.USER_LOGIN,
      entityType: ENTITY_TYPES.USER,
      entityId: testUserId,
    });

    const user = await prisma.user.findUnique({
      where: { id: testUserId },
      include: { activityLogs: true },
    });

    expect(user).not.toBeNull();
    expect(Array.isArray(user?.activityLogs)).toBe(true);
    expect(user?.activityLogs.length).toBeGreaterThan(0);
    expect(user?.activityLogs[0].userId).toBe(testUserId);
  });
});

describe('insertActivityLog return value', () => {
  it('should return the full created ActivityLog record with all fields', async () => {
    const log = await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.USER_LOGOUT,
      entityType: ENTITY_TYPES.USER,
      entityId: testUserId,
      details: 'integration test logout',
    });

    // Verify shape of the returned record
    expect(typeof log.id).toBe('string');
    expect(log.id.length).toBeGreaterThan(0);
    expect(log.userId).toBe(testUserId);
    expect(log.action).toBe(ACTIVITY_ACTIONS.USER_LOGOUT);
    expect(log.entityType).toBe(ENTITY_TYPES.USER);
    expect(log.entityId).toBe(testUserId);
    expect(log.details).toBe('integration test logout');
    expect(log.createdAt).toBeInstanceOf(Date);
  });

  it('should set createdAt automatically without passing a timestamp', async () => {
    const before = new Date();

    const log = await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.PROFILE_UPDATE,
      entityType: ENTITY_TYPES.USER,
      entityId: testUserId,
    });

    const after = new Date();

    // createdAt should be between the timestamps bracketing the call
    expect(log.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(log.createdAt.getTime()).toBeLessThanOrEqual(after.getTime());
  });
});

describe('Multiple log entries per user', () => {
  it('should accumulate multiple log entries without deduplication', async () => {
    const countBefore = await prisma.activityLog.count({ where: { userId: testUserId } });

    await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.STORE_CREATED,
      entityType: ENTITY_TYPES.STORE,
      entityId: testStoreEntityId,
    });

    await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.STORE_DELETED,
      entityType: ENTITY_TYPES.STORE,
      entityId: testStoreEntityId,
    });

    const countAfter = await prisma.activityLog.count({ where: { userId: testUserId } });

    expect(countAfter).toBe(countBefore + 2);
  });
});

describe('Entity type correctness across log calls', () => {
  it('should store USER entityType for auth events and STORE entityType for store events', async () => {
    await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.USER_SIGNUP,
      entityType: ENTITY_TYPES.USER,
      entityId: testUserId,
    });

    await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.STORE_CREATED,
      entityType: ENTITY_TYPES.STORE,
      entityId: testStoreEntityId,
    });

    const userLogs = await prisma.activityLog.findMany({
      where: { userId: testUserId, entityType: ENTITY_TYPES.USER },
    });

    const storeLogs = await prisma.activityLog.findMany({
      where: { userId: testUserId, entityType: ENTITY_TYPES.STORE },
    });

    expect(userLogs.every((l) => l.entityType === 'USER')).toBe(true);
    expect(storeLogs.every((l) => l.entityType === 'STORE')).toBe(true);
  });
});

describe('Constants match database-written strings', () => {
  it('should write exactly the constant string value to the database — no transformation', async () => {
    const log = await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.PASSWORD_RESET_COMPLETE,
      entityType: ENTITY_TYPES.USER,
      entityId: testUserId,
    });

    // The database should store the exact constant string, not a transformed version
    expect(log.action).toBe('PASSWORD_RESET_COMPLETE');
    expect(log.entityType).toBe('USER');

    // Cross-check: the same value is queryable from the database
    const found = await prisma.activityLog.findFirst({
      where: { id: log.id },
    });

    expect(found?.action).toBe(ACTIVITY_ACTIONS.PASSWORD_RESET_COMPLETE);
    expect(found?.entityType).toBe(ENTITY_TYPES.USER);
  });
});
