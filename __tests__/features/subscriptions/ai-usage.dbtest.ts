import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { incrementAiUsageData } from '@/features/subscriptions/data';
import { assertAiQuotaOrThrow } from '@/features/subscriptions/services/check-ai-quota.service';
import { getUtcMonthStart } from '@/features/subscriptions/utils/ai-period.utils';
import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'test-ai-usage-user-id';

beforeAll(async () => {
  await prisma.$executeRaw`DELETE FROM ai_usage WHERE user_id = ${TEST_USER_ID}`;
  await prisma.subscription.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

  await prisma.user.create({
    data: {
      id: TEST_USER_ID,
      email: 'aiusage@test.com',
      username: 'aiusageuser',
      supabaseId: 'supabase-aiusage-id',
      subscription: { create: { accountType: AccountType.FREE } },
    },
  });
});

afterAll(async () => {
  await prisma.$executeRaw`DELETE FROM ai_usage WHERE user_id = ${TEST_USER_ID}`;
  await prisma.subscription.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
});

describe('AI usage tracking', () => {
  it('should upsert and increment usage for the current UTC month', async () => {
    const periodStart = getUtcMonthStart(new Date());

    const first = await incrementAiUsageData(TEST_USER_ID, periodStart, {
      callsDelta: 1,
      tokensDelta: 123,
    });

    expect(first.callsUsed).toBe(1);
    expect(first.tokensUsed).toBe(123);

    const second = await incrementAiUsageData(TEST_USER_ID, periodStart, {
      callsDelta: 2,
      tokensDelta: 10,
    });

    expect(second.callsUsed).toBe(3);
    expect(second.tokensUsed).toBe(133);
  });

  it('should throw when the FREE calls quota is reached', async () => {
    const periodStart = getUtcMonthStart(new Date());

    await prisma.$executeRaw`
      DELETE FROM ai_usage
      WHERE user_id = ${TEST_USER_ID}
        AND period_start = ${periodStart}
    `;

    // Bring callsUsed to 20 (FREE limit)
    await incrementAiUsageData(TEST_USER_ID, periodStart, {
      callsDelta: 20,
      tokensDelta: 0,
    });

    await expect(
      assertAiQuotaOrThrow({
        userId: TEST_USER_ID,
        accountType: AccountType.FREE,
      })
    ).rejects.toThrow('errors.ai.limitReached.calls');
  });
});
