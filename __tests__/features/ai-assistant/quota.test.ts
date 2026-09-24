/**
 * AI Assistant — Quota Enforcement Tests
 *
 * These tests verify the quota infrastructure critical paths:
 * - checkQuotaService returns allowed: true when callsUsed is below the plan limit
 * - checkQuotaService returns allowed: false when callsUsed equals the plan limit (FREE = 20)
 * - incrementCallsUsedData upserts an AiUsage record for the current month's
 *   periodStart and increments callsUsed by 1
 *
 * Each test uses isolated data and cleans up after itself.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'bun:test';

import { checkQuotaService } from '@/features/ai-assistant/services/check-quota.service';
import { getAiUsageData } from '@/features/ai-assistant/data/get-ai-usage.data';
import { incrementCallsUsedData } from '@/features/ai-assistant/data/increment-calls-used.data';
import { getCurrentPeriodStart } from '@/features/ai-assistant/utils/period-start';
import { QUOTA_LIMITS } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { prisma } from '@/lib/prisma';

// Unique identifiers to prevent conflicts with other test runs
const TEST_EMAIL = 'ai-quota-test-user@example.com';
const TEST_SUPABASE_ID = 'ai-quota-test-supabase-id-001';

let testUserId: string;

beforeAll(async () => {
  // Clean up any leftover test data from previous runs
  await prisma.aiUsage.deleteMany({
    where: { user: { email: TEST_EMAIL } },
  });
  await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });

  // Create a test user
  const user = await prisma.user.create({
    data: {
      email: TEST_EMAIL,
      username: 'ai-quota-test-user',
      supabaseId: TEST_SUPABASE_ID,
    },
  });
  testUserId = user.id;
});

afterAll(async () => {
  // Clean up in dependency order (child → parent)
  await prisma.aiUsage.deleteMany({ where: { userId: testUserId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

beforeEach(async () => {
  // Reset usage record before each test so tests are fully isolated
  await prisma.aiUsage.deleteMany({ where: { userId: testUserId } });
});

describe('checkQuotaService', () => {
  it('should return allowed: true when callsUsed is below the FREE plan limit', async () => {
    // Arrange: create a usage record with callsUsed below the FREE limit (20)
    const periodStart = getCurrentPeriodStart();
    await prisma.aiUsage.create({
      data: {
        userId: testUserId,
        periodStart,
        callsUsed: 10,
        tokensUsed: 0,
      },
    });

    // Act
    const status = await checkQuotaService({
      userId: testUserId,
      planType: 'FREE',
    });

    // Assert
    expect(status.allowed).toBe(true);
    expect(status.used).toBe(10);
    expect(status.limit).toBe(QUOTA_LIMITS['FREE']);
    expect(status.remaining).toBe(10);
  });

  it('should return allowed: false when callsUsed equals the FREE plan limit (20)', async () => {
    // Arrange: create a usage record at exactly the FREE limit
    const periodStart = getCurrentPeriodStart();
    await prisma.aiUsage.create({
      data: {
        userId: testUserId,
        periodStart,
        callsUsed: QUOTA_LIMITS['FREE'], // 20
        tokensUsed: 0,
      },
    });

    // Act
    const status = await checkQuotaService({
      userId: testUserId,
      planType: 'FREE',
    });

    // Assert
    expect(status.allowed).toBe(false);
    expect(status.used).toBe(QUOTA_LIMITS['FREE']);
    expect(status.limit).toBe(QUOTA_LIMITS['FREE']);
    expect(status.remaining).toBe(0);
  });

  it('should return allowed: true for a PRO user below the PRO limit', async () => {
    // Arrange: create a usage record with callsUsed above FREE limit but below PRO
    const periodStart = getCurrentPeriodStart();
    await prisma.aiUsage.create({
      data: {
        userId: testUserId,
        periodStart,
        callsUsed: 50, // above FREE=20, below PRO=100
        tokensUsed: 0,
      },
    });

    // Act
    const status = await checkQuotaService({
      userId: testUserId,
      planType: 'PRO',
    });

    // Assert
    expect(status.allowed).toBe(true);
    expect(status.limit).toBe(QUOTA_LIMITS['PRO']);
    expect(status.remaining).toBe(50);
  });
});

describe('incrementCallsUsedData', () => {
  it('should upsert an AiUsage record and increment callsUsed by 1', async () => {
    // Arrange: create a baseline record
    const periodStart = getCurrentPeriodStart();
    await prisma.aiUsage.create({
      data: {
        userId: testUserId,
        periodStart,
        callsUsed: 5,
        tokensUsed: 0,
      },
    });

    // Act
    const updated = await incrementCallsUsedData(testUserId);

    // Assert: callsUsed incremented by exactly 1
    expect(updated.callsUsed).toBe(6);
    expect(updated.userId).toBe(testUserId);
    expect(updated.periodStart).toEqual(periodStart);
  });

  it('should correctly report the current period start as the 1st of the current UTC month at midnight', () => {
    const periodStart = getCurrentPeriodStart();

    // Must be the 1st day
    expect(periodStart.getUTCDate()).toBe(1);
    // Must be at midnight UTC
    expect(periodStart.getUTCHours()).toBe(0);
    expect(periodStart.getUTCMinutes()).toBe(0);
    expect(periodStart.getUTCSeconds()).toBe(0);
    expect(periodStart.getUTCMilliseconds()).toBe(0);
  });
});

describe('getAiUsageData', () => {
  it('should create a new AiUsage record with callsUsed=0 when none exists for the period', async () => {
    // Act: no prior record for this user
    const usage = await getAiUsageData(testUserId);

    // Assert
    expect(usage.userId).toBe(testUserId);
    expect(usage.callsUsed).toBe(0);
    expect(usage.tokensUsed).toBe(0);
    expect(usage.periodStart).toEqual(getCurrentPeriodStart());
  });
});
