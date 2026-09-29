"use server"

import { prisma } from "@/lib/prisma";

/**
 * Get a branch with its associated store data.
 * Used for ownership validation in inventory operations.
 */
export async function getBranchWithStoreData(branchId: string) {
  return await prisma.branch.findUnique({
    where: { id: branchId, deletedAt: null },
    include: {
      store: true,
    },
  });
}
