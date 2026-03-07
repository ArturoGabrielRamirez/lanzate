"use server";
/**
 * Increment AI Usage Data Function
 *
 * Pure database operation to upsert and increment a user's AI usage counters.
 */

import { randomUUID } from 'crypto';

import { SUBSCRIPTION_ERROR_MESSAGES } from '@/features/subscriptions/config';
import type { IncrementAiUsageInput } from '@/features/subscriptions/types/ai-usage.types';
import { prisma } from '@/lib/prisma';

export async function incrementAiUsageData(
  userId: string,
  periodStart: Date,
  input: IncrementAiUsageInput
): Promise<{
  userId: string;
  periodStart: Date;
  callsUsed: number;
  tokensUsed: number;
}> {
  const id = randomUUID();

  const rows = await prisma.$queryRaw<
    {
      userId: string;
      periodStart: Date;
      callsUsed: number;
      tokensUsed: number;
    }[]
  >`
    INSERT INTO ai_usage (id, user_id, period_start, calls_used, tokens_used, created_at, updated_at)
    VALUES (${id}, ${userId}, ${periodStart}, ${input.callsDelta}, ${input.tokensDelta}, NOW(), NOW())
    ON CONFLICT (user_id, period_start)
    DO UPDATE SET
      calls_used = ai_usage.calls_used + EXCLUDED.calls_used,
      tokens_used = ai_usage.tokens_used + EXCLUDED.tokens_used,
      updated_at = NOW()
    RETURNING
      user_id as "userId",
      period_start as "periodStart",
      calls_used as "callsUsed",
      tokens_used as "tokensUsed"
  `;

  if (!rows[0]) {
    throw new Error(SUBSCRIPTION_ERROR_MESSAGES.AI_USAGE_UPSERT_FAILED);
  }

  return rows[0];
}
