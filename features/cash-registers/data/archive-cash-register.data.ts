import { STILL_OPEN_CASH_SHIFT_WHERE } from '@/features/cash-registers/constants/cash-registers.constants';

import type { Prisma } from '@prisma/client';

/**
 * Archive Cash Register Data
 *
 * Marks `deletedAt` (spec §4.2 "Archivar") — the register is never hard
 * deleted. Takes NO lock: the caller already holds what spec §4.0's order
 * asks for before writing a register (store KEY SHARE → branch KEY SHARE →
 * the branch's cash-registers advisory → register NO KEY UPDATE), and already
 * checked it has no open shift, no cash left and no pending supplier
 * payments, and isn't the branch's last active register.
 */
export async function archiveCashRegisterData(tx: Prisma.TransactionClient, registerId: string): Promise<void> {
  await tx.cashRegister.update({ where: { id: registerId }, data: { deletedAt: new Date() } });
}

/** How many active registers this branch has — spec §4.2 "Rechaza si es la última caja activa". */
export async function countActiveCashRegistersData(tx: Prisma.TransactionClient, branchId: string): Promise<number> {
  return tx.cashRegister.count({ where: { branchId, deletedAt: null } });
}

/**
 * Whether this register has an open shift — spec §4.2 "Rechaza con turno
 * abierto". Stage 19: an unclosed `CONFLICT` counts too
 * (`STILL_OPEN_CASH_SHIFT_WHERE`): its close writes the withdrawal on this
 * register.
 */
export async function cashRegisterHasOpenShiftData(tx: Prisma.TransactionClient, registerId: string): Promise<boolean> {
  const shift = await tx.cashShift.findFirst({ where: { registerId, ...STILL_OPEN_CASH_SHIFT_WHERE }, select: { id: true } });
  return shift !== null;
}

/** Whether this register has a `PENDING` supplier payment — spec §4.2 "Rechaza ... con pagos pendientes a proveedor". */
export async function cashRegisterHasPendingSupplierPaymentsData(tx: Prisma.TransactionClient, registerId: string): Promise<boolean> {
  const payment = await tx.cashSupplierPayment.findFirst({ where: { registerId, status: 'PENDING' }, select: { id: true } });
  return payment !== null;
}
