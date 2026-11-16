import { SupplierPaymentStatus } from '@prisma/client';

import { STILL_OPEN_CASH_SHIFT_WHERE } from '@/features/cash-registers/constants/cash-registers.constants';
import type { BranchCashBlockers } from '@/features/cash-registers/types/cash-registers.types';
import type { PrismaTransactionClient } from '@/features/global/types';
import { prisma } from '@/lib/prisma';

/**
 * What keeps a branch from being archived on the cash-registers side (spec
 * §4.12, S7): an open shift, a register with cash left inside, or a `PENDING`
 * supplier payment on one of its registers.
 *
 * Plain reads, no lock. Inside the archiving transaction the caller already
 * holds the branch `FOR UPDATE`: opening a shift, contributing cash and
 * assigning a supplier payment all take the branch `KEY SHARE` first (§4.0),
 * so they either committed before these reads or wait for the archive.
 * Withdrawing cash does not take the branch, but it only ever lowers the cash.
 *
 * Without `tx` it is only a hint for the screen (the delete-branch dialog).
 */
export async function getBranchCashBlockersData(
  branchId: string,
  tx?: PrismaTransactionClient,
): Promise<BranchCashBlockers> {
  const client = tx ?? prisma;

  const openShift = await client.cashShift.findFirst({
    // Stage 19 (Horacio's decision 2): an unclosed `CONFLICT` shift blocks like an open one
    where: { branchId, ...STILL_OPEN_CASH_SHIFT_WHERE },
    select: { id: true },
  });

  const registerWithCash = await client.cashRegister.findFirst({
    where: { branchId, lastClosedCash: { gt: 0 } },
    select: { id: true },
  });

  const pendingSupplierPayment = await client.cashSupplierPayment.findFirst({
    where: { status: SupplierPaymentStatus.PENDING, register: { branchId } },
    select: { id: true },
  });

  return {
    hasOpenShifts: openShift !== null,
    hasCashInRegisters: registerWithCash !== null,
    hasPendingSupplierPayments: pendingSupplierPayment !== null,
  };
}
