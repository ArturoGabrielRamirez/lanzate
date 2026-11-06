import { Prisma } from '@prisma/client'

import { prisma } from '@/lib/prisma'

/** Windows older than this are deleted when a new one opens. */
const PRUNE_AFTER_MS = 24 * 60 * 60 * 1000

/**
 * Counts one call of a public action for a caller in the current fixed window
 * and returns how many it has made in it, this one included (A5).
 *
 * One atomic upsert, so two calls at once never read the same count. The
 * first call of a window also deletes the windows older than a day, so the
 * table only holds the last day.
 */
export async function hitPublicRateLimitData(
  { scope, keyHash, windowMs }: { scope: string; keyHash: string; windowMs: number },
  now = new Date(),
): Promise<number> {
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs)

  const [row] = await prisma.$queryRaw<{ hits: number }[]>(Prisma.sql`
    INSERT INTO public_rate_limits (scope, key_hash, window_start, hits)
    VALUES (${scope}, ${keyHash}, ${windowStart}, 1)
    ON CONFLICT (scope, key_hash, window_start)
    DO UPDATE SET hits = public_rate_limits.hits + 1
    RETURNING hits
  `)
  const hits = Number(row.hits)

  if (hits === 1) {
    await prisma.publicRateLimit.deleteMany({ where: { windowStart: { lt: new Date(now.getTime() - PRUNE_AFTER_MS) } } })
  }

  return hits
}
