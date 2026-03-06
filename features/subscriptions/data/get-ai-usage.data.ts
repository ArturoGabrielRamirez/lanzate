"use server";
/**
 * Get AI Usage Data Function
 *
 * Pure database operation to retrieve a user's AI usage for a given period.
 */

import { prisma } from '@/lib/prisma';

export async function getAiUsageData(
  userId: string,
  periodStart: Date
): Promise<{
  userId: string;
  periodStart: Date;
  callsUsed: number;
  tokensUsed: number;
} | null> {
  const rows = await prisma.$queryRaw<
    {
      userId: string;
      periodStart: Date;
      callsUsed: number;
      tokensUsed: number;
    }[]
  >`
    SELECT
      user_id as "userId",
      period_start as "periodStart",
      calls_used as "callsUsed",
      tokens_used as "tokensUsed"
    FROM ai_usage
    WHERE user_id = ${userId}
      AND period_start = ${periodStart}
    LIMIT 1
  `;

  return rows[0] ?? null;
}
