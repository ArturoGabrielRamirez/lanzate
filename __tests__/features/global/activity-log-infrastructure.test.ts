/**
 * Activity Log Infrastructure Tests (Group 1)
 *
 * Tests for:
 * - insertActivityLog data function
 * - ACTIVITY_ACTIONS and ENTITY_TYPES constants
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { prisma } from '@/lib/prisma';

const testUserId = 'test-actlog-infra-user';

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { id: testUserId } });
  await prisma.user.create({
    data: {
      id: testUserId,
      email: 'actlog-infra@test.com',
      username: 'actloginfra',
      supabaseId: 'supabase-actlog-infra-id',
    },
  });
});

afterAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: testUserId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

describe('ACTIVITY_ACTIONS constants', () => {
  it('should contain all expected action strings', () => {
    expect(ACTIVITY_ACTIONS.USER_SIGNUP).toBe('USER_SIGNUP');
    expect(ACTIVITY_ACTIONS.USER_LOGIN).toBe('USER_LOGIN');
    expect(ACTIVITY_ACTIONS.USER_LOGOUT).toBe('USER_LOGOUT');
    expect(ACTIVITY_ACTIONS.PASSWORD_RESET_REQUEST).toBe('PASSWORD_RESET_REQUEST');
    expect(ACTIVITY_ACTIONS.PASSWORD_RESET_COMPLETE).toBe('PASSWORD_RESET_COMPLETE');
    expect(ACTIVITY_ACTIONS.PROFILE_UPDATE).toBe('PROFILE_UPDATE');
    expect(ACTIVITY_ACTIONS.STORE_CREATED).toBe('STORE_CREATED');
    expect(ACTIVITY_ACTIONS.STORE_DELETED).toBe('STORE_DELETED');
  });
});

describe('ENTITY_TYPES constants', () => {
  it('should contain USER and STORE', () => {
    expect(ENTITY_TYPES.USER).toBe('USER');
    expect(ENTITY_TYPES.STORE).toBe('STORE');
  });
});

describe('insertActivityLog', () => {
  it('should create a log entry with all required fields', async () => {
    const log = await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.USER_SIGNUP,
      entityType: ENTITY_TYPES.USER,
      entityId: testUserId,
    });

    expect(log.id).toBeTruthy();
    expect(log.userId).toBe(testUserId);
    expect(log.action).toBe('USER_SIGNUP');
    expect(log.entityType).toBe('USER');
    expect(log.entityId).toBe(testUserId);
    expect(log.details).toBeNull();
    expect(log.createdAt).toBeInstanceOf(Date);
  });

  it('should create a log entry with optional details field', async () => {
    const log = await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.PROFILE_UPDATE,
      entityType: ENTITY_TYPES.USER,
      entityId: testUserId,
      details: 'Updated email',
    });

    expect(log.details).toBe('Updated email');
  });

  it('should throw when userId does not reference a valid user (FK violation)', async () => {
    let threw = false;
    try {
      await insertActivityLog({
        userId: 'non-existent-user-id-xyz',
        action: ACTIVITY_ACTIONS.USER_LOGIN,
        entityType: ENTITY_TYPES.USER,
        entityId: 'non-existent-user-id-xyz',
      });
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });
});
