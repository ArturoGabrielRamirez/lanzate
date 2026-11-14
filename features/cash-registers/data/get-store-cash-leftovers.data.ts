import { SupplierPaymentStatus } from '@prisma/client';

import type { StoreCashLeftovers } from '@/features/cash-registers/types/cash-registers.types';
import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * What a store that is closing leaves behind on the cash-registers side (spec
 * §4.12, Q3): the registers with cash still inside and the `PENDING` supplier
 * payments. Closing does not block on them — they are captured right before
 * the close, purely for the `STORE_DELETED` activity log, same as
 * `getUnresolvedBatchItemsByStoreData`.
 *
 * Plain reads, no lock: the caller holds the store `FOR UPDATE`, and every
 * path that changes a register's cash or a supplier payment takes the store
 * `KEY SHARE` first (§4.0).
 */
export async function getStoreCashLeftoversData(tx: PrismaTransactionClient, storeId: string): Promise<StoreCashLeftovers> {
  const registersWithCash = await tx.cashRegister.findMany({
    where: { storeId, lastClosedCash: { gt: 0 } },
    select: { id: true, name: true, lastClosedCash: true, branch: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const pendingSupplierPayments = await tx.cashSupplierPayment.findMany({
    where: { storeId, status: SupplierPaymentStatus.PENDING },
    select: { id: true },
    orderBy: { createdAt: 'asc' },
  });

  return {
    cashLeftInRegisters: registersWithCash.map((register) => ({
      registerId: register.id,
      registerName: register.name,
      branchId: register.branch.id,
      branchName: register.branch.name,
      amount: register.lastClosedCash.toNumber(),
    })),
    pendingSupplierPaymentIds: pendingSupplierPayments.map((payment) => payment.id),
  };
}
