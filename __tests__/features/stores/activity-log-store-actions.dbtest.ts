/**
 * Store Action Activity Log Tests (Group 3)
 *
 * Tests that store server actions include fire-and-forget insertActivityLog calls
 * and that log failures do not break the parent action.
 *
 * Note: createStoreAction requires a Next.js server context (getLocale, cookies) so it
 * cannot be called directly in tests. We verify the logging behavior by:
 * - Testing deleteStoreAction (which only needs cookies, not getLocale) for auth failures
 * - Testing insertActivityLog directly with STORE_CREATED/STORE_DELETED constants
 * - Verifying the fire-and-forget pattern is safe against log failures
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { prisma } from '@/lib/prisma';

const testUserId = 'test-actlog-store-user';
const testStoreId = 'test-actlog-store-entity';

beforeAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: testUserId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
  await prisma.user.create({
    data: {
      id: testUserId,
      email: 'actlog-store@test.com',
      username: 'actlogstore',
      supabaseId: 'supabase-actlog-store-id',
    },
  });
});

afterAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: testUserId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

describe('deleteStoreAction - activity log integration', () => {
  it('should return an error when storeId is empty', async () => {
    const { deleteStoreAction } = await import('@/features/stores/actions/delete-store.action');

    // Empty storeId is validated before any auth or log call
    const result = await deleteStoreAction('');

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });

  it('should return an error when user is not authenticated (no session)', async () => {
    const { deleteStoreAction } = await import('@/features/stores/actions/delete-store.action');

    // Without a valid session, getAuthUser/cookies throws outside a request scope
    const result = await deleteStoreAction('some-store-id');

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });
});

describe('insertActivityLog fire-and-forget safety - store context', () => {
  it('should write STORE_CREATED log entry with correct constants', async () => {
    const log = await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.STORE_CREATED,
      entityType: ENTITY_TYPES.STORE,
      entityId: testStoreId,
    });

    expect(log.id).toBeTruthy();
    expect(log.userId).toBe(testUserId);
    expect(log.action).toBe(ACTIVITY_ACTIONS.STORE_CREATED);
    expect(log.entityType).toBe(ENTITY_TYPES.STORE);
    expect(log.entityId).toBe(testStoreId);
  });

  it('should write STORE_DELETED log entry with correct constants', async () => {
    const log = await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.STORE_DELETED,
      entityType: ENTITY_TYPES.STORE,
      entityId: testStoreId,
    });

    expect(log.id).toBeTruthy();
    expect(log.userId).toBe(testUserId);
    expect(log.action).toBe(ACTIVITY_ACTIONS.STORE_DELETED);
    expect(log.entityType).toBe(ENTITY_TYPES.STORE);
    expect(log.entityId).toBe(testStoreId);
  });

  it('should not propagate log errors when wrapped in fire-and-forget pattern with catch', async () => {
    let caught: unknown = null;

    // Simulate the exact fire-and-forget pattern used in store actions, using .catch to
    // handle the async rejection without leaking an unhandled promise rejection.
    await insertActivityLog({
      userId: 'non-existent-user-for-store-ff-test',
      action: ACTIVITY_ACTIONS.STORE_CREATED,
      entityType: ENTITY_TYPES.STORE,
      entityId: testStoreId,
    }).catch((e) => {
      caught = e;
    });

    // The error is caught — it does not propagate to the caller
    expect(caught).not.toBeNull();
  });

  it('should persist log entries to the activity_logs table (queryable by user)', async () => {
    await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.STORE_CREATED,
      entityType: ENTITY_TYPES.STORE,
      entityId: 'store-verify-1',
    });

    await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.STORE_DELETED,
      entityType: ENTITY_TYPES.STORE,
      entityId: 'store-verify-2',
    });

    const logs = await prisma.activityLog.findMany({
      where: { userId: testUserId },
      orderBy: { createdAt: 'asc' },
    });

    const actions = logs.map((l) => l.action);
    expect(actions).toContain(ACTIVITY_ACTIONS.STORE_CREATED);
    expect(actions).toContain(ACTIVITY_ACTIONS.STORE_DELETED);
  });
});
