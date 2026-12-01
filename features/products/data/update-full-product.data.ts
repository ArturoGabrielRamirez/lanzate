import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getActiveBatchQuantitySumData } from '@/features/product-expiry/data/get-active-batch-quantity-sum.data';
import { hasUndeclaredStockData } from '@/features/product-expiry/data/has-undeclared-stock.data';
import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { UNLIMITED_STOCK_MOVEMENT_REASON } from '@/features/products/constants/stock-adjustment.constants';
import { archiveOrDeleteVariantData } from '@/features/products/data/archive-or-delete-variant.data';
import { clearVariantStockRowsData } from '@/features/products/data/clear-variant-stock-rows.data';
import type { UpdateFullProductInput, ProductWithAllRelations } from '@/features/products/types/product.types';
import { findExistingVariant } from '@/features/products/utils/find-existing-variant';
import { resolveAttributeDefinition } from '@/features/products/utils/resolve-attribute-definition';
import { resolveVariantStockWrite } from '@/features/products/utils/resolve-variant-stock-write';
import { lockStoreBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Units a product (or one variant) still holds, in stock rows or in lotes.
 *
 * Guards "Stock ilimitado" on products that track expiry: the stock of those
 * lives in lotes, and going unlimited would drop the stock rows and leave the
 * lotes frozen (untracked sales never deduct). The form already locks the
 * switch; this is the server side. A variant with nothing left can still go
 * unlimited — the create form allows unlimited variants in expiry products.
 */
async function hasUnitsInStockOrLots(
    tx: PrismaTransactionClient,
    where: { productId: string } | { variantId: string },
): Promise<boolean> {
    const lots = await tx.productBatch.aggregate({
        where: { ...where, quantity: { gt: 0 } },
        _sum: { quantity: true },
    });
    if ((lots._sum.quantity ?? 0) > 0) return true;

    const stock = await tx.variantInventory.aggregate({
        where: {
            quantity: { gt: 0 },
            variant: 'productId' in where ? { productId: where.productId } : { id: where.variantId },
        },
        _sum: { quantity: true },
    });
    return (stock._sum.quantity ?? 0) > 0;
}

/**
 * Update Full Product Data Function
 *
 * Updates a product and all its related data (variants, attributes, images, digital info)
 * within a single database transaction.
 *
 * Never rewrites stock a variant already has: per-branch stock changes only
 * through "Ajustar stock" (adjustInventoryService) or lotes. This save can
 * only set initial stock where there is none (see the inventory block below).
 *
 * @param actorUserId - recorded on the inventory movements this save writes
 */
export async function updateFullProductData(
    productId: string,
    input: UpdateFullProductInput,
    actorUserId: string | null = null
): Promise<ProductWithAllRelations> {
    await prisma.$transaction(async (tx) => {
        // A save that can touch stock (variants: initial stock, going unlimited,
        // archiving the ones removed from the form) locks the store's branches
        // before the product and its variants — the order every stock writer
        // uses (sales-bajo-stock-lock-order.md), so a transfer or a branch close
        // at the same instant goes first or waits instead of deadlocking with
        // the stock rows and movements written below.
        if (input.variants || input.basicInfo?.trackInventory === false) {
            await lockStoreBranchesForStockData(tx, { productId });
        }

        // A deleted product ("Eliminar producto" with sales) can't be edited or
        // reactivated. The row lock serializes with that delete
        // (archiveOrDeleteProductData takes FOR UPDATE), so a save at the same
        // instant either lands first or finds it deleted. NO KEY UPDATE, the
        // lock the product update below takes anyway: sales of the product
        // (FK checks, KEY SHARE) don't wait for it.
        const [live] = await tx.$queryRaw<{ deleted_at: Date | null }[]>`SELECT deleted_at FROM products WHERE id = ${productId} FOR NO KEY UPDATE`;
        if (!live || live.deleted_at) {
            throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
        }

        // 1. Update basic info if provided
        if (input.basicInfo) {
            // Defense in depth for tracksExpiry: this is the shared sink for
            // every UI path that flips it (wizard, admin detail toggle, the
            // empty-state "Activar" CTA in the Lotes tab) besides the two
            // dedicated standalone actions (enable/disable-expiry-tracking),
            // none of which validate on their own. See docs/product-edit-variants.md.
            // A product with stock and lots out of step is rejected here: it is
            // activated with its initial lots through activateExpiryWithLotsService,
            // which flips tracksExpiry in its own transaction, not through this path.
            if (input.basicInfo.tracksExpiry !== undefined) {
                const current = await tx.product.findUnique({
                    where: { id: productId },
                    select: { tracksExpiry: true },
                });

                if (current && current.tracksExpiry !== input.basicInfo.tracksExpiry) {
                    if (input.basicInfo.tracksExpiry) {
                        if (await hasUndeclaredStockData(productId, tx)) {
                            throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK);
                        }
                    } else {
                        if ((await getActiveBatchQuantitySumData(productId, tx)) > 0) {
                            throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_ACTIVE_BATCHES);
                        }
                    }
                }
            }

            // "Stock ilimitado" for the whole product while it tracks expiry
            // (sales-full-audit-2026-10-28.md, M14) — see hasUnitsInStockOrLots
            if (input.basicInfo.trackInventory === false) {
                const finalTracksExpiry = input.basicInfo.tracksExpiry ?? (await tx.product.findUnique({
                    where: { id: productId },
                    select: { tracksExpiry: true },
                }))?.tracksExpiry ?? false;
                if (finalTracksExpiry && await hasUnitsInStockOrLots(tx, { productId })) {
                    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNLIMITED_STOCK_WITH_LOTS);
                }
            }

            await tx.product.update({
                where: { id: productId },
                data: {
                    ...(input.basicInfo.name && { name: input.basicInfo.name }),
                    ...(input.basicInfo.description !== undefined && { description: input.basicInfo.description }),
                    ...(input.basicInfo.slug && { slug: input.basicInfo.slug }),
                    ...(input.basicInfo.brand !== undefined && { brand: input.basicInfo.brand }),
                    ...(input.basicInfo.status && { status: input.basicInfo.status }),
                    ...(input.basicInfo.isDigital !== undefined && { isDigital: input.basicInfo.isDigital }),
                    ...(input.basicInfo.isFeatured !== undefined && { isFeatured: input.basicInfo.isFeatured }),
                    ...(input.basicInfo.isNew !== undefined && { isNew: input.basicInfo.isNew }),
                    ...(input.basicInfo.allowPromotions !== undefined && { allowPromotions: input.basicInfo.allowPromotions }),
                    // Always on: "Stock ilimitado" lives on each variant. A caller that still
                    // sends the product as unlimited gets all its variants unlimited instead
                    // (after the variants block below) — sales-bajo-restock-untracked.md
                    ...(input.basicInfo.trackInventory !== undefined && { trackInventory: true }),
                    ...(input.basicInfo.tracksExpiry !== undefined && { tracksExpiry: input.basicInfo.tracksExpiry }),
                    ...(input.basicInfo.expiryAlertDaysOverride !== undefined && { expiryAlertDaysOverride: input.basicInfo.expiryAlertDaysOverride }),
                    ...(input.basicInfo.seoTitle !== undefined && { seoTitle: input.basicInfo.seoTitle }),
                    ...(input.basicInfo.seoDescription !== undefined && { seoDescription: input.basicInfo.seoDescription }),
                    ...(input.basicInfo.urlSlug !== undefined && { urlSlug: input.basicInfo.urlSlug }),
                    ...(input.basicInfo.ogImageUrl !== undefined && { ogImageUrl: input.basicInfo.ogImageUrl }),
                },
            });
        }

        // 2. Replace attributes if provided (delete existing, create new)
        if (input.attributes) {
            const { storeId } = await tx.product.findUniqueOrThrow({
                where: { id: productId },
                select: { storeId: true },
            });

            // Delete existing attributes (cascades to values via Prisma)
            await tx.productAttribute.deleteMany({
                where: { productId },
            });

            // Create new attributes
            for (const attr of input.attributes) {
                const definition = await resolveAttributeDefinition(tx, storeId, attr.name, attr.type);
                await tx.productAttribute.create({
                    data: {
                        name: definition.name,
                        type: definition.type,
                        productId,
                        definitionId: definition.id,
                        values: {
                            create: attr.values.map((v) => ({
                                id: v.id,
                                value: v.value,
                            })),
                        },
                    },
                });
            }
        }

        // 3. Replace variants if provided
        //
        // Upsert by id (preferred) or sku (fallback), NOT delete+recreate — a
        // variant that keeps the same row id keeps every FK pointing at it
        // (ProductBatch, OrderItem, InventoryReservation, InventoryMovement).
        // The old delete+recreate pattern broke two ways, both confirmed
        // against real data: OrderItem.variantId is onDelete: Restrict, so
        // deleting a variant with any sales history threw a foreign key error
        // and rolled back the whole save; and ProductBatch.variantId is
        // onDelete: SetNull, so deleting a variant with expiry lotes silently
        // orphaned them (variantId → null, invisible to FEFO deduction from
        // then on). See docs/product-edit-variants.md (hallazgos 1-2).
        if (input.variants) {
            // storeId to find the main branch for initialStock (mirrors create
            // flow); tracksExpiry — final value of this save — because stock of
            // those products only ever comes from lotes
            const productRecord = await tx.product.findUnique({
                where: { id: productId },
                select: { storeId: true, tracksExpiry: true },
            });
            // A new variant takes its product's store (the SKU is unique per store)
            if (!productRecord) throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
            const stockFromLotsOnly = productRecord?.tracksExpiry ?? false;

            // Snapshot of the product's currently-active variants, before any
            // change in this save — used both to match incoming variants to
            // existing rows (update in place) and to know which existing
            // variants the merchant removed from the form.
            const existingVariants = await tx.productVariant.findMany({
                where: { productId, deletedAt: null },
                select: {
                    id: true,
                    sku: true,
                    inventory: {
                        where: { branch: { deletedAt: null } },
                        select: { branchId: true, quantity: true, lowStockThreshold: true },
                    },
                },
            });
            const existingById = new Map(existingVariants.map((v) => [v.id, v]));
            const existingBySku = new Map(existingVariants.map((v) => [v.sku, v]));
            const savedInventory = new Map(existingVariants.map((v) => [v.sku, v.inventory]));
            // The variants the form left untouched are not in `input.variants` but must not be archived
            const matchedExistingIds = new Set<string>(input.keptVariantIds);

            for (const variant of input.variants) {
                // id first (stable even if the merchant edits the sku this
                // save), sku as fallback (covers variants whose id never made
                // it into the form state, or legacy callers).
                const existingMatch = findExistingVariant(variant, existingById, existingBySku);

                let variantId: string;
                if (existingMatch) {
                    matchedExistingIds.add(existingMatch.id);
                    const updated = await tx.productVariant.update({
                        where: { id: existingMatch.id },
                        data: {
                            sku: variant.sku,
                            price: variant.price,
                            cost: variant.cost,
                            barcode: variant.barcode,
                            trackInventory: variant.trackInventory ?? true,
                        },
                    });
                    variantId = updated.id;
                } else {
                    const created = await tx.productVariant.create({
                        data: {
                            sku: variant.sku,
                            price: variant.price,
                            cost: variant.cost,
                            barcode: variant.barcode,
                            productId,
                            storeId: productRecord.storeId,
                            trackInventory: variant.trackInventory ?? true,
                        },
                    });
                    variantId = created.id;
                }

                // Re-link attribute values. Step 2 above already deleted and
                // recreated ProductAttribute/ProductAttributeValue with new
                // ids, so even a variant kept in place needs its
                // VariantAttributeValue rows rebuilt against the new value
                // ids — safe, no other table depends on this junction row.
                await tx.variantAttributeValue.deleteMany({ where: { variantId } });
                if (variant.attributeValueIds && variant.attributeValueIds.length > 0) {
                    await tx.variantAttributeValue.createMany({
                        data: variant.attributeValueIds.map((attributeValueId) => ({
                            variantId,
                            attributeValueId,
                        })),
                    });
                }

                // Inventory priority. Stock a variant already has is NEVER
                // rewritten here — the old code deleted every branch's row and
                // wrote the form's number (pre-filled with the total of all
                // branches) into the main branch on every save, moving stock
                // between branches and reviving units sold while the form was
                // open (sales-full-audit-2026-10-28.md, C5). `resolveVariantStockWrite`
                // decides the shape (clear-rows/set-explicit/create-initial/
                // restore-previous/keep); two things sit around that decision:
                // an expiry-tracked product's stock only ever comes from lotes
                // (stockFromLotsOnly forces "untouched" regardless of what the
                // resolver says), and going unlimited (clear-rows) is guarded by
                // M14 and leaves a MANUAL_ADJUSTMENT movement per branch cleared.
                const explicitInventory = input.inventory?.filter((inv) => inv.variantSku === variant.sku) ?? []
                const prev = savedInventory.get(variant.sku) ?? []

                const stockWrite = resolveVariantStockWrite({
                    trackInventory: variant.trackInventory,
                    hasExplicitInventory: explicitInventory.length > 0,
                    initialStock: variant.initialStock,
                    isNewVariant: !existingMatch,
                    existingRowCount: existingMatch?.inventory.length ?? 0,
                });

                if (stockWrite === 'clear-rows') {
                    if (existingMatch) {
                        // Expiry products: same rule as the product-level check above (M14)
                        if (stockFromLotsOnly && await hasUnitsInStockOrLots(tx, { variantId })) {
                            throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNLIMITED_STOCK_WITH_LOTS);
                        }
                        await clearVariantStockRowsData(tx, [variantId], actorUserId, UNLIMITED_STOCK_MOVEMENT_REASON);
                    }
                } else if (stockFromLotsOnly || stockWrite === 'keep') {
                    // Untouched: an expiry product's stock only ever comes from lotes, and an
                    // existing variant with stock rows only changes through "Ajustar stock".
                } else if (stockWrite === 'set-explicit') {
                    // Per-branch upsert — a branch the caller doesn't mention keeps its stock;
                    // a delete-then-recreate here would silently drop it.
                    for (const inv of explicitInventory) {
                        await tx.variantInventory.upsert({
                            where: { variantId_branchId: { variantId, branchId: inv.branchId } },
                            update: { quantity: inv.quantity },
                            create: {
                                variantId,
                                branchId: inv.branchId,
                                quantity: inv.quantity,
                                lowStockThreshold: inv.lowStockThreshold ?? LOW_STOCK_DEFAULT_THRESHOLD,
                            },
                        });
                    }
                } else if (stockWrite === 'create-initial' && variant.initialStock != null && productRecord?.storeId) {
                    // First load of the stock (a new variant, or one with no rows yet): the branch
                    // chosen in the form, which must be an open branch of this store, or the main
                    // one, same as create. A variant that already has rows never gets here.
                    const mainBranch = await tx.branch.findFirst({
                        where: input.initialStockBranchId
                            ? { id: input.initialStockBranchId, storeId: productRecord.storeId, deletedAt: null }
                            : { storeId: productRecord.storeId, isMain: true, deletedAt: null },
                    });
                    if (input.initialStockBranchId && !mainBranch) throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
                    if (mainBranch) {
                        await tx.variantInventory.upsert({
                            where: { variantId_branchId: { variantId, branchId: mainBranch.id } },
                            update: { quantity: variant.initialStock },
                            create: {
                                variantId,
                                branchId: mainBranch.id,
                                quantity: variant.initialStock,
                                lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD,
                            },
                        });
                    }
                } else if (stockWrite === 'restore-previous') {
                    // Brand new variant, stock field untouched — restore from a
                    // same-sku row that existed before (e.g. sku was reused).
                    for (const inv of prev) {
                        await tx.variantInventory.create({
                            data: {
                                variantId,
                                branchId: inv.branchId,
                                quantity: inv.quantity,
                                lowStockThreshold: inv.lowStockThreshold,
                            },
                        });
                    }
                }
            }

            // Variants that existed before this save but weren't matched above
            // — the merchant removed them from the form. archiveOrDeleteVariantData
            // archives (soft-delete, stock to 0) or blocks depending on order history —
            // shared with the standalone "Eliminar" action, see its own docstring.
            for (const existing of existingVariants) {
                if (matchedExistingIds.has(existing.id)) continue;
                await archiveOrDeleteVariantData(tx, existing.id, actorUserId);
            }
        }

        // 3b. The product sent as unlimited (only an older caller does it now —
        // the form sends it per variant): every variant goes unlimited, with
        // its rows cleared like the variant switch does. M14 was checked above.
        if (input.basicInfo?.trackInventory === false) {
            const all = await tx.productVariant.findMany({ where: { productId }, select: { id: true } });
            await tx.productVariant.updateMany({ where: { productId }, data: { trackInventory: false } });
            await clearVariantStockRowsData(tx, all.map((v) => v.id), actorUserId, UNLIMITED_STOCK_MOVEMENT_REASON);
        }

        // 4. Replace images if provided — persist crop coordinates when present
        if (input.images) {
            await tx.productImage.deleteMany({
                where: { productId },
            });

            await tx.productImage.createMany({
                data: input.images.map((img) => ({
                    productId,
                    url: img.url,
                    altText: img.altText,
                    position: img.position,
                    isPrimary: img.isPrimary,
                    // Write crop coordinates when present; null clears any existing crop
                    cropX: img.cropCoords?.x ?? null,
                    cropY: img.cropCoords?.y ?? null,
                    cropWidth: img.cropCoords?.width ?? null,
                    cropHeight: img.cropCoords?.height ?? null,
                    cropScale: img.cropCoords?.scale ?? null,
                })),
            });
        }

        // 5. Update physical product data if provided
        if (input.physicalProduct) {
            await tx.physicalProduct.upsert({
                where: { productId },
                update: {
                    weight: input.physicalProduct.weight,
                    weightUnit: input.physicalProduct.weightUnit,
                    width: input.physicalProduct.width,
                    widthUnit: input.physicalProduct.widthUnit,
                    height: input.physicalProduct.height,
                    heightUnit: input.physicalProduct.heightUnit,
                    depth: input.physicalProduct.depth,
                    depthUnit: input.physicalProduct.depthUnit,
                },
                create: {
                    productId,
                    weight: input.physicalProduct.weight,
                    weightUnit: input.physicalProduct.weightUnit,
                    width: input.physicalProduct.width,
                    widthUnit: input.physicalProduct.widthUnit,
                    height: input.physicalProduct.height,
                    heightUnit: input.physicalProduct.heightUnit,
                    depth: input.physicalProduct.depth,
                    depthUnit: input.physicalProduct.depthUnit,
                },
            });
        }

        // 6. Update digital product data if provided
        if (input.digitalProduct) {
            await tx.digitalProduct.upsert({
                where: { productId },
                update: {
                    downloadUrl: input.digitalProduct.downloadUrl,
                    fileName: input.digitalProduct.fileName,
                    fileType: input.digitalProduct.fileType,
                    fileSize: input.digitalProduct.fileSize,
                    // null clears a limit: undefined would leave the old one in place
                    downloadLimit: input.digitalProduct.downloadLimit ?? null,
                },
                create: {
                    productId,
                    downloadUrl: input.digitalProduct.downloadUrl,
                    fileName: input.digitalProduct.fileName,
                    fileType: input.digitalProduct.fileType,
                    fileSize: input.digitalProduct.fileSize,
                    downloadLimit: input.digitalProduct.downloadLimit,
                    downloadCount: 0,
                },
            });
        }
    });

    // Fetch and return the complete updated product
    const completeProduct = await prisma.product.findUnique({
        where: { id: productId },
        include: {
            variants: {
                where: { deletedAt: null },
                orderBy: { createdAt: 'asc' },
            },
            images: {
                orderBy: { position: 'asc' },
            },
            digitalProduct: true,
            physicalProduct: true,
            attributes: {
                include: {
                    values: true,
                },
            },
            _count: {
                select: {
                    variants: { where: { deletedAt: null } },
                    images: true,
                    reviews: true,
                },
            },
        },
    });

    // Serialize Decimal fields to numbers for Client Component / Server Action compatibility
    const serialized = {
        ...completeProduct,
        variants: completeProduct!.variants.map((v) => ({
            ...v,
            price: v.price.toNumber(),
            promotionalPrice: v.promotionalPrice?.toNumber() ?? null,
            cost: v.cost?.toNumber() ?? null,
        })),
    };

    return serialized as unknown as ProductWithAllRelations;
}
