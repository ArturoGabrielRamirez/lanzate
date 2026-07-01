import type { DbUserIdResult } from '@/features/auth/types';
import { prisma } from '@/lib/prisma';

/**
 * Resolves our internal DB user from a Facebook user ID.
 *
 * Queries auth.identities (Supabase schema) to find the matching Supabase UUID,
 * then resolves the internal User row via supabaseId.
 *
 * Returns { id } on match, or null if the user is not found in either table.
 */
export async function getDbUserByFacebookIdData(
  facebookUserId: string,
): Promise<DbUserIdResult | null> {
  const identities = await prisma.$queryRaw<{ user_id: string }[]>`
    SELECT user_id
    FROM auth.identities
    WHERE provider = 'facebook'
      AND identity_data->>'sub' = ${facebookUserId}
    LIMIT 1
  `;

  if (identities.length === 0) return null;

  const supabaseUserId = identities[0].user_id;

  return prisma.user.findFirst({
    where: { supabaseId: supabaseUserId },
    select: { id: true },
  });
}
