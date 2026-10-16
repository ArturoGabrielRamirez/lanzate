import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import type { UpdateFullProductInput, ProductWithAllRelations } from '@/features/products/types/product.types';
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
                    ...(input.basicInfo.isOnSale !== undefined && { isOnSale: input.basicInfo.isOnSale }),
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
            // Delete existing attributes (cascades to values via Prisma)
            await tx.productAttribute.deleteMany({
                where: { productId },
            });

            // Create new attributes
            for (const attr of input.attributes) {
                await tx.productAttribute.create({
                    data: {
                        name: attr.name,
                        type: attr.type,
                        productId,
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
        if (input.variants) {
            // Get storeId to find main branch for initialStock (mirrors create flow)
            const productRecord = await tx.product.findUnique({
                where: { id: productId },
                select: { storeId: true },
            });

            // Preserve existing inventory before deleting variants so stock is not lost
            const existingVariants = await tx.productVariant.findMany({
                where: { productId },
                select: { sku: true, inventory: { select: { branchId: true, quantity: true, lowStockThreshold: true } } },
            });
            const savedInventory = new Map(existingVariants.map((v) => [v.sku, v.inventory]));

            // Delete existing variants (cascades to inventory and attribute values)
            await tx.productVariant.deleteMany({
                where: { productId },
            });

            // Create new variants
            for (const variant of input.variants) {
                const createdVariant = await tx.productVariant.create({
                    data: {
                        sku: variant.sku,
                        price: variant.price,
                        promotionalPrice: variant.promotionalPrice,
                        cost: variant.cost,
                        barcode: variant.barcode,
                        productId,
                        trackInventory: variant.trackInventory ?? true,
                    },
                });

                // Link variant to attribute values
                if (variant.attributeValueIds && variant.attributeValueIds.length > 0) {
                    await tx.variantAttributeValue.createMany({
                        data: variant.attributeValueIds.map((attributeValueId) => ({
                            variantId: createdVariant.id,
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
                // 3. Restore previously saved inventory (user did not touch stock field)
                const explicitInventory = input.inventory?.filter((inv) => inv.variantSku === variant.sku) ?? []
                const prev = savedInventory.get(variant.sku) ?? []

                if (variant.trackInventory === false) {
                    // No VariantInventory rows — intentionally dropping any previous stock.
                } else if (explicitInventory.length > 0) {
                    for (const inv of explicitInventory) {
                        await tx.variantInventory.create({
                            data: {
                                variantId: createdVariant.id,
                                branchId: inv.branchId,
                                quantity: inv.quantity,
                                lowStockThreshold: inv.lowStockThreshold ?? LOW_STOCK_DEFAULT_THRESHOLD,
                            },
                        });
                    }
                } else if (variant.initialStock != null && productRecord?.storeId) {
                    // User entered a stock value in the form — use main branch (same as create)
                    const mainBranch = await tx.branch.findFirst({
                        where: { storeId: productRecord.storeId, isMain: true, deletedAt: null },
                    });
                    if (mainBranch) {
                        await tx.variantInventory.create({
                            data: {
                                variantId: createdVariant.id,
                                branchId: mainBranch.id,
                                quantity: variant.initialStock,
                                lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD,
                            },
                        });
                    }
                } else {
                    // User did not touch stock — restore all previous inventory records
                    for (const inv of prev) {
                        await tx.variantInventory.create({
                            data: {
                                variantId: createdVariant.id,
                                branchId: inv.branchId,
                                quantity: inv.quantity,
                                lowStockThreshold: inv.lowStockThreshold,
                            },
                        });
                    }
                }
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
                    variants: true,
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
