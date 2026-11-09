import { cache } from "react";

import { getStockLotGapsData } from "@/features/product-expiry/data/get-stock-lot-gaps.data";
import type { AdminVariantDetail } from "@/features/products/types/product-detail.types";
import { isStockTracked } from "@/features/products/utils/is-stock-tracked";
import { variantDisplaySku } from "@/features/products/utils/variant-display-sku";
import { prisma } from "@/lib/prisma";

export const getVariantAdminDetailData = cache(async function getVariantAdminDetailData(
  variantId: string,
  storeId: string,
): Promise<AdminVariantDetail | null> {
  const variant = await prisma.productVariant.findFirst({
    // A variant of a deleted product is hidden with it (sales-bajo-archived-variant-stock.md)
    where: { id: variantId, product: { storeId, deletedAt: null } },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          description: true,
          status: true,
          isDigital: true,
          trackInventory: true,
          allowPromotions: true,
          tracksExpiry: true,
          storeId: true,
          store: { select: { taxRate: true } },
          _count: { select: { variants: { where: { deletedAt: null } } } },
          attributes: {
            select: {
              id: true,
              name: true,
              values: { select: { id: true, value: true } },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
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
            select: { name: true, isMain: true },
          },
        },
        orderBy: { branch: { isMain: "desc" } },
      },
    },
  });

  if (!variant) return null;

  // The open branches of the store that have no stock row for this variant: shown as "no stock loaded"
  const storeBranches = await prisma.branch.findMany({
    where: { storeId: variant.product.storeId, deletedAt: null },
    select: { id: true, name: true, isMain: true },
    orderBy: [{ isMain: "desc" }, { name: "asc" }],
  });
  const branchesWithRows = new Set(variant.inventory.map((inv) => inv.branchId));

  // Stock vs lots per branch, for products that track expiry (bloque 2)
  const stockGaps = variant.product.tracksExpiry ? await getStockLotGapsData({ variantId: variant.id }) : [];

  return {
    id: variant.id,
    sku: variantDisplaySku(variant),
    barcode: variant.barcode,
    price: variant.price.toNumber(),
    promotionalPrice: variant.promotionalPrice?.toNumber() ?? null,
    cost: variant.cost?.toNumber() ?? null,
    weight: variant.weight,
    weightUnit: variant.weightUnit,
    width: variant.width,
    widthUnit: variant.widthUnit,
    height: variant.height,
    heightUnit: variant.heightUnit,
    depth: variant.depth,
    depthUnit: variant.depthUnit,
    downloadUrl: variant.downloadUrl,
    fileName: variant.fileName,
    fileType: variant.fileType,
    fileSize: variant.fileSize,
    downloadLimit: variant.downloadLimit,
    isStockTracked: isStockTracked({ productTrackInventory: variant.product.trackInventory, variantTrackInventory: variant.trackInventory }),
    totalStock: variant.inventory.reduce((sum, inv) => sum + inv.quantity, 0),
    inventory: variant.inventory.map((inv) => ({
      branchId: inv.branchId,
      branchName: inv.branch.name,
      quantity: inv.quantity,
      lowStockThreshold: inv.lowStockThreshold,
      isMain: inv.branch.isMain,
    })),
    branchesWithoutStock: storeBranches
      .filter((branch) => !branchesWithRows.has(branch.id))
      .map((branch) => ({ branchId: branch.id, branchName: branch.name, isMain: branch.isMain })),
    stockGaps: stockGaps.map(({ branchId, branchName, stock, lots }) => ({ branchId, branchName, stock, lots })),
    attributeValues: variant.attributeValues.map((av) => ({
      attribute: {
        name: av.attributeValue.attribute.name,
        type: av.attributeValue.attribute.type,
      },
      value: av.attributeValue.value,
    })),
    isLastVariant: variant.product._count.variants === 1,
    isArchived: variant.deletedAt !== null,
    product: {
      id: variant.product.id,
      name: variant.product.name,
      description: variant.product.description,
      status: variant.product.status,
      isDigital: variant.product.isDigital,
      trackInventory: variant.product.trackInventory,
      allowPromotions: variant.product.allowPromotions,
      tracksExpiry: variant.product.tracksExpiry,
      storeId: variant.product.storeId,
      attributes: variant.product.attributes.map((attr) => ({
        id: attr.id,
        name: attr.name,
        values: attr.values.map((v) => ({ id: v.id, value: v.value })),
      })),
    },
    storeTaxRate: variant.product.store.taxRate.toNumber(),
  };
});
