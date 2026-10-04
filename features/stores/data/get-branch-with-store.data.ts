"use server"

import { prisma } from "@/lib/prisma";

/**
 * Get a branch with its associated store data.
 *
 * Used for ownership validation in inventory operations (default,
 * excludes archived branches — you can't transfer stock in/out of one)
 * and for the branch detail page, which passes `includeArchived: true`
 * so an archived branch's page still renders as a read-only historical view.
 */
export async function getBranchWithStoreData(branchId: string, includeArchived = false) {
  return await prisma.branch.findUnique({
    where: includeArchived ? { id: branchId } : { id: branchId, deletedAt: null },
    include: {
      store: true,
    },
  });
}
