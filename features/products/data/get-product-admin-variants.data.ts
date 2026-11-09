import type { AdminProductVariant } from '@/features/products/types/product-detail.types';
import { isStockTracked } from '@/features/products/utils/is-stock-tracked';
import { prisma } from '@/lib/prisma';

export async function getProductAdminVariantsData(
  productId: string,
  storeId: string,
): Promise<AdminProductVariant[] | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId, storeId, deletedAt: null }, // deleted products are hidden (sales-bajo-archived-variant-stock.md)
    include: {
      variants: {
        where: { deletedAt: null },
        include: {
          attributeValues: {
            include: {
              attributeValue: {
                include: {
                  attribute: true,
                },
              },
            },
          },
          inventory: {
            // M25 (resto): closed branches must not inflate totalStock.
            where: { branch: { deletedAt: null } },
            include: {
              branch: {
                select: { name: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!product) return null;

  return product.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    barcode: v.barcode,
    price: v.price.toNumber(),
    promotionalPrice: v.promotionalPrice?.toNumber() ?? null,
    cost: v.cost?.toNumber() ?? null,
    totalStock: v.inventory.reduce((sum, inv) => sum + inv.quantity, 0),
    isStockTracked: isStockTracked({ productTrackInventory: product.trackInventory, variantTrackInventory: v.trackInventory }),
    tracksExpiry: product.tracksExpiry,
    inventory: v.inventory.map((inv) => ({
      branchId: inv.branchId,
      branchName: inv.branch.name,
      quantity: inv.quantity,
      lowStockThreshold: inv.lowStockThreshold,
    })),
    attributeValues: v.attributeValues.map((av) => ({
      attribute: {
        name: av.attributeValue.attribute.name,
        type: av.attributeValue.attribute.type,
      },
      value: av.attributeValue.value,
    })),
  }));
}
