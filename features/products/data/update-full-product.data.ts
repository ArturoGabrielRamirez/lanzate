import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getActiveBatchQuantitySumData } from '@/features/product-expiry/data/get-active-batch-quantity-sum.data';
import { hasUndeclaredStockData } from '@/features/product-expiry/data/has-undeclared-stock.data';
import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import { archiveOrDeleteVariantData } from '@/features/products/data/archive-or-delete-variant.data';
import type { UpdateFullProductInput, ProductWithAllRelations } from '@/features/products/types/product.types';
import { findExistingVariant } from '@/features/products/utils/find-existing-variant';
import { resolveAttributeDefinition } from '@/features/products/utils/resolve-attribute-definition';
import { resolveVariantStockWrite } from '@/features/products/utils/resolve-variant-stock-write';
import { prisma } from '@/lib/prisma';

/**
 * Update Full Product Data Function
 *
 * Updates a product and all its related data (variants, attributes, images, digital info)
 * within a single database transaction.
 */
export async function updateFullProductData(
    productId: string,
    input: UpdateFullProductInput
): Promise<ProductWithAllRelations> {
    await prisma.$transaction(async (tx) => {
        // 1. Update basic info if provided
        if (input.basicInfo) {
            // Defense in depth for tracksExpiry: this is the shared sink for
            // every UI path that flips it (wizard, admin detail toggle, the
            // empty-state "Activar" CTA in the Lotes tab) besides the two
            // dedicated standalone actions (enable/disable-expiry-tracking),
            // none of which validate on their own. See docs/product-edit-variants.md.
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
                    ...(input.basicInfo.trackInventory !== undefined && { trackInventory: input.basicInfo.trackInventory }),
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
            // Get storeId to find main branch for initialStock (mirrors create flow)
            const productRecord = await tx.product.findUnique({
                where: { id: productId },
                select: { storeId: true },
            });

            // Snapshot of the product's currently-active variants, before any
            // change in this save — used both to match incoming variants to
            // existing rows (update in place) and to know which existing
            // variants the merchant removed from the form.
            const existingVariants = await tx.productVariant.findMany({
                where: { productId, deletedAt: null },
                select: { id: true, sku: true, inventory: { select: { branchId: true, quantity: true, lowStockThreshold: true } } },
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

                // Inventory priority (mirrors create flow):
                // 0. trackInventory explicitly false ("Stock ilimitado") — no
                //    inventory rows at all, and skip restoring old ones. This
                //    is what makes the toggle actually take effect — without
                //    this branch, initialStock is undefined either way
                //    ("ilimitado" or "untouched"), so the code fell through to
                //    branch 3 and silently restored the merchant's old stock.
                // 1. Explicit per-branch inventory from input
                // 2. User-provided initialStock → main branch (user explicitly changed stock field)
                // 3. Restore previously saved inventory (user did not touch
                //    stock field) — only applies to a variant that didn't keep
                //    its own row (new variant reusing a freed-up sku); an
                //    updated variant's own inventory rows are already correct
                //    and untouched, so branches 0-2 clear them first via
                //    deleteMany (same variantId now reused for a fresh write,
                //    VariantInventory is unique on variantId+branchId).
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
                        await tx.variantInventory.deleteMany({ where: { variantId } });
                    }
                } else if (stockWrite === 'set-explicit') {
                    if (existingMatch) {
                        await tx.variantInventory.deleteMany({ where: { variantId } });
                    }
                    for (const inv of explicitInventory) {
                        await tx.variantInventory.create({
                            data: {
                                variantId,
                                branchId: inv.branchId,
                                quantity: inv.quantity,
                                lowStockThreshold: inv.lowStockThreshold ?? LOW_STOCK_DEFAULT_THRESHOLD,
                            },
                        });
                    }
                } else if (stockWrite === 'create-initial' && variant.initialStock != null && productRecord?.storeId) {
                    // First load of the stock (a new variant, or one with no rows yet): the main
                    // branch, same as create. A variant that already has rows never gets here.
                    const mainBranch = await tx.branch.findFirst({
                        where: { storeId: productRecord.storeId, isMain: true, deletedAt: null },
                    });
                    if (mainBranch) {
                        await tx.variantInventory.create({
                            data: {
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
                // else ('keep'): an existing variant with its stock rows — they already belong to
                // this same variantId and only an adjustment changes them, nothing to do.
            }

            // Variants that existed before this save but weren't matched above
            // — the merchant removed them from the form. archiveOrDeleteVariantData
            // archives (soft-delete) or blocks depending on order history —
            // shared with the standalone "Eliminar" action, see its own docstring.
            for (const existing of existingVariants) {
                if (matchedExistingIds.has(existing.id)) continue;
                await archiveOrDeleteVariantData(tx, existing.id);
            }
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
                    expirationDate: input.digitalProduct.expirationDate,
                    downloadLimit: input.digitalProduct.downloadLimit,
                },
                create: {
                    productId,
                    downloadUrl: input.digitalProduct.downloadUrl,
                    fileName: input.digitalProduct.fileName,
                    fileType: input.digitalProduct.fileType,
                    fileSize: input.digitalProduct.fileSize,
                    expirationDate: input.digitalProduct.expirationDate,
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
