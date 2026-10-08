import { prisma } from "@/lib/prisma";

/**
 * Get all product variants for a store with their inventory across all branches.
 * Also returns the list of branches for the store.
 *
 * `inventory` is filtered to `branch.deletedAt: null` — without this, a
 * variant's inventory rows on an archived branch (left behind when that
 * branch had only zero-quantity rows at archive time, see
 * delete-branch.service.ts's hasStock check) would still come back here.
 * Today that's harmless by coincidence (those orphaned rows are always
 * quantity=0, so summing them changes nothing — see
 * inventory-list-container.tsx's getTotalStock), but it's the same "looks
 * safe because of an invariant elsewhere" situation already fixed
 * structurally for store closure (docs/account-store-branch-lifecycle.md
 * §3.2) — filtering explicitly here means it stays correct even if that
 * invariant ever stops holding, instead of by accident.
 *
 * @param storeId - The store ID to fetch inventory for
 * @returns Object with variants and branches arrays
 */
export async function getStoreInventoryData(storeId: string) {
  const [variants, branches] = await Promise.all([
    prisma.productVariant.findMany({
      where: {
        product: {
          storeId,
        },
      },
      select: {
        id: true,
        sku: true,
        barcode: true,
        price: true,
        promotionalPrice: true,
        cost: true,
        productId: true,
        createdAt: true,
        updatedAt: true,
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            images: {
              where: {
                isPrimary: true,
              },
              take: 1,
            },
          },
        },
        inventory: {
          where: {
            branch: { deletedAt: null },
          },
          select: {
            id: true,
            quantity: true,
            branchId: true,
            branch: {
              select: {
                id: true,
                name: true,
                isMain: true,
              },
            },
          },
        },
      },
      orderBy: {
        product: {
          name: "asc",
        },
      },
    }),
    prisma.branch.findMany({
      where: {
        storeId,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        isMain: true,
      },
      orderBy: [
        {
          isMain: "desc",
        },
        {
          name: "asc",
        },
      ],
    }),
  ]);

  return { variants, branches };
}
