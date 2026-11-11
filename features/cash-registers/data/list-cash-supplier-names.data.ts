import { prisma } from '@/lib/prisma';

const SUPPLIER_NAMES_LIMIT = 10;

/**
 * List Cash Supplier Names Data
 *
 * Spec §4.7 "Autocompletado de proveedor": the distinct supplier names of
 * this store's `CashMovement` and `CashSupplierPayment` rows, filtered by
 * `query` (case-insensitive, matches anywhere), up to 10. Both tables are
 * indexed by `[storeId, supplierName]`.
 */
export async function listCashSupplierNamesData(storeId: string, query: string): Promise<string[]> {
  const trimmed = query.trim();

  const [movementNames, supplierPaymentNames] = await Promise.all([
    prisma.cashMovement.findMany({
      where: { storeId, supplierName: { not: null, ...(trimmed ? { contains: trimmed, mode: 'insensitive' as const } : {}) } },
      select: { supplierName: true },
      distinct: ['supplierName'],
      take: SUPPLIER_NAMES_LIMIT,
    }),
    prisma.cashSupplierPayment.findMany({
      where: { storeId, ...(trimmed ? { supplierName: { contains: trimmed, mode: 'insensitive' as const } } : {}) },
      select: { supplierName: true },
      distinct: ['supplierName'],
      take: SUPPLIER_NAMES_LIMIT,
    }),
  ]);

  const names = new Set<string>();
  for (const row of [...movementNames, ...supplierPaymentNames]) {
    if (row.supplierName) names.add(row.supplierName);
  }

  return [...names].sort((a, b) => a.localeCompare(b)).slice(0, SUPPLIER_NAMES_LIMIT);
}
