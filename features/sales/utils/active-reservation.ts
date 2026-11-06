import { Prisma } from '@prisma/client'

/**
 * A reservation that still holds stock (block 3, C4): ACTIVE and not past its
 * deadline. An expired one stops counting the instant it expires, without
 * waiting for the job that cancels its order. POS señas have no deadline.
 *
 * Every read of "units held by reservations" uses one of these two, so the
 * POS, the storefront and "Ajustar stock" always agree.
 */
export const LIVE_RESERVATION_SQL = Prisma.sql`status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())`

export function liveReservationWhere(now = new Date()): Prisma.InventoryReservationWhereInput {
  return { status: 'ACTIVE', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }
}

/** Whether a reservation row (raw SQL shape) is past its deadline. */
export function isReservationExpired(row: { expires_at: Date | null }, now = new Date()): boolean {
  return row.expires_at !== null && row.expires_at.getTime() <= now.getTime()
}
