import type { CreateStoreExpenseDataInput, StoreExpenseRow } from '@/features/cash-registers/types/cash-registers.types';
import type { PrismaTransactionClient } from '@/features/global/types';
import { prisma } from '@/lib/prisma';

import type { StoreExpense } from '@prisma/client';

/** A `StoreExpense` with its amount as a number. */
function toStoreExpenseRow(expense: StoreExpense): StoreExpenseRow {
  return {
    id: expense.id,
    storeId: expense.storeId,
    branchId: expense.branchId,
    category: expense.category,
    amount: expense.amount.toNumber(),
    reason: expense.reason,
    description: expense.description,
    receiptUrl: expense.receiptUrl,
    spentAt: expense.spentAt,
    createdByUserId: expense.createdByUserId,
    voidedAt: expense.voidedAt,
    voidedByUserId: expense.voidedByUserId,
    voidReason: expense.voidReason,
    createdAt: expense.createdAt,
  };
}

/**
 * The store of an off-drawer expense, read without a lock (stage 18): the
 * void action needs it to check the permission before the transaction. A
 * store id never changes, so the read is stable. `null` when it doesn't exist.
 */
export async function getStoreExpenseStoreIdData(expenseId: string): Promise<string | null> {
  const expense = await prisma.storeExpense.findUnique({ where: { id: expenseId }, select: { storeId: true } });
  return expense?.storeId ?? null;
}

/**
 * Whether the branch belongs to the store. Read inside the expense's
 * transaction, after the branch's own lock (`lockOpenBranchForStockData`
 * only says whether it exists and is open).
 */
export async function isBranchOfStoreData(tx: PrismaTransactionClient, branchId: string, storeId: string): Promise<boolean> {
  const branch = await tx.branch.findFirst({ where: { id: branchId, storeId }, select: { id: true } });
  return branch !== null;
}

/**
 * Create Store Expense Data
 *
 * Spec §4.15: the insert of an off-drawer expense. Takes NO lock: the caller
 * already holds the store KEY SHARE and, with a branch, the branch KEY SHARE
 * (spec §4.0's order).
 */
export async function createStoreExpenseData(tx: PrismaTransactionClient, input: CreateStoreExpenseDataInput): Promise<StoreExpenseRow> {
  const expense = await tx.storeExpense.create({
    data: {
      storeId: input.storeId,
      branchId: input.branchId,
      category: input.category,
      amount: input.amount,
      reason: input.reason,
      description: input.description,
      receiptUrl: input.receiptUrl,
      spentAt: input.spentAt,
      createdByUserId: input.createdByUserId,
    },
  });

  return toStoreExpenseRow(expense);
}

/**
 * Void Store Expense Data
 *
 * Spec §4.15: `updateMany` conditioned on `voidedAt IS NULL` and the store,
 * so two voids at once leave one winner (the `UPDATE`'s own row lock orders
 * them, and the second one's re-check sees it voided). Returns how many rows
 * changed: 0 means it doesn't exist in this store or it was already void
 * (`storeExpenseExistsData` tells them apart).
 */
export async function voidStoreExpenseData(
  tx: PrismaTransactionClient,
  input: { expenseId: string; storeId: string; voidedByUserId: string; voidReason: string },
): Promise<number> {
  const { count } = await tx.storeExpense.updateMany({
    where: { id: input.expenseId, storeId: input.storeId, voidedAt: null },
    data: { voidedAt: new Date(), voidedByUserId: input.voidedByUserId, voidReason: input.voidReason },
  });
  return count;
}

/**
 * After a void that changed nothing: whether the expense exists in this store
 * (then it was already void) or not.
 */
export async function storeExpenseExistsData(tx: PrismaTransactionClient, expenseId: string, storeId: string): Promise<boolean> {
  const expense = await tx.storeExpense.findFirst({ where: { id: expenseId, storeId }, select: { id: true } });
  return expense !== null;
}
