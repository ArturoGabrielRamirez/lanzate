import type {
  CashShiftByClientReference,
  CreateCashShiftInput,
  CreatedCashShift,
  LastClosedShiftRow,
} from '@/features/cash-registers/types/cash-registers.types';

import type { Prisma } from '@prisma/client';

/**
 * Open Cash Shift Data
 *
 * The two plain reads/writes `openCashShiftService` needs besides the locks
 * of `cash-locks.data.ts` (spec §4.3): the register's last closed shift (for
 * `previousShiftId`, the "pase de caja") and the insert itself.
 */

/** The register's most recently closed shift, if any — for `previousShiftId` ("pase de caja", §4.3). */
export async function getLastClosedShiftData(tx: Prisma.TransactionClient, registerId: string): Promise<LastClosedShiftRow | null> {
  return tx.cashShift.findFirst({
    where: { registerId, status: 'CLOSED' },
    orderBy: { closedAt: 'desc' },
    select: { id: true },
  });
}

/**
 * Inserts the new shift. Takes NO lock: the caller already holds what spec
 * §4.0's order asks for before an insert (store KEY SHARE, the employee row
 * SHARE when not the owner, the branch KEY SHARE, the register NO KEY UPDATE).
 *
 * Can still fail with `P2002` on `cash_shifts_one_open_per_user_idx`
 * (`store_id`, `opened_by_user_id`) — two openings of the same person on
 * different registers, which nothing here serializes (spec §3.4) — translated
 * to `CASH_SHIFT_ALREADY_OPEN` by `actionWrapper`.
 */
export async function createCashShiftData(tx: Prisma.TransactionClient, input: CreateCashShiftInput): Promise<CreatedCashShift> {
  return tx.cashShift.create({
    data: {
      storeId: input.storeId,
      branchId: input.branchId,
      registerId: input.registerId,
      openedByUserId: input.openedByUserId,
      openingExpectedCash: input.openingExpectedCash,
      openingCountedCash: input.openingCountedCash,
      openingDifferenceReason: input.openingDifferenceReason,
      previousShiftId: input.previousShiftId,
      clientReferenceId: input.clientReferenceId,
      ...(input.status ? { status: input.status } : {}),
      ...(input.openedAt ? { openedAt: input.openedAt } : {}),
    },
    select: { id: true, openedAt: true },
  });
}

/**
 * The shift recorded with this `clientReferenceId` at this store (stage 19,
 * spec §4.16), read without a lock: the reference is set once, at the
 * insert, and `[storeId, clientReferenceId]` is unique. It makes a repeated
 * offline opening idempotent and translates the reference of a shift opened
 * without connection into its id (sales, movements and the close of that
 * shift). The caller locks the shift afterwards if it needs to.
 */
export async function findCashShiftByClientReferenceData(
  tx: Prisma.TransactionClient,
  storeId: string,
  clientReferenceId: string,
): Promise<CashShiftByClientReference | null> {
  return tx.cashShift.findUnique({
    where: { storeId_clientReferenceId: { storeId, clientReferenceId } },
    select: { id: true, storeId: true, branchId: true, registerId: true, status: true, closedAt: true },
  });
}
