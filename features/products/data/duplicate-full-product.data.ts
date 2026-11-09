import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { lockOpenStoreBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Duplicate Full Product Data Function
 *
 * Clones a product and all its related data within a single Prisma transaction:
 * - Base product (name + " (copia)", status DRAFT, unique slug)
 * - Attributes and attribute values (new IDs, same values)
 * - Variants (modified SKU, same price/cost/barcode)
 * - VariantInventory for the branches where the original variant already has stock (quantity reset to 0)
 * - Images (same URLs, new records)
 * - DigitalProduct or PhysicalProduct (downloadCount reset to 0)
 *
 * @param productId - The source product ID to duplicate
 * @param storeId - The store ID (for ownership and branch lookup)
 * @returns The newly created product ID
 */
export async function duplicateFullProductData(
    productId: string,
    storeId: string,
): Promise<{ id: string; name: string }> {
    // Fetch the original product with all relations
    const original = await prisma.product.findUnique({
        where: { id: productId, deletedAt: null },
        include: {
            variants: {
                include: {
                    attributeValues: true,
                    inventory: true,
                },
            },
            images: { orderBy: { position: 'asc' } },
            digitalProduct: true,
            physicalProduct: true,
            attributes: {
                include: { values: true },
            },
        },
    });

    if (!original || original.storeId !== storeId) {
        throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    // Build a unique slug using timestamp
    const uniqueSlug = `${original.slug}-copia-${Date.now()}`;
    const newName = `${original.name} (copia)`;

    const newProduct = await prisma.$transaction(async (tx) => {
        // 0. The store's branches, FOR KEY SHARE, and the open ones read under
        // that lock, before anything else (the stock lock order,
        // lock-branches-for-stock.data.ts): the copy only gets stock rows in
        // open branches, and a close that commits in the middle can't leave
        // one in a closed branch (sales-bajo-sale-branch-locks.md)
        const copiesStockRows = original.variants.some((variant) => variant.inventory.length > 0);
        const activeBranchIds = new Set(
            copiesStockRows ? (await lockOpenStoreBranchesForStockData(tx, storeId)).map((branch) => branch.id) : [],
        );

        // 1. Create base product
        const createdProduct = await tx.product.create({
            data: {
                name: newName,
                description: original.description,
                slug: uniqueSlug,
                brand: original.brand,
                status: 'DRAFT',
                isDigital: original.isDigital,
                isFeatured: false,
                isNew: false,
                allowPromotions: original.allowPromotions,
                trackInventory: original.trackInventory,
                seoTitle: original.seoTitle,
                seoDescription: original.seoDescription,
                urlSlug: original.urlSlug ? `${original.urlSlug}-copia` : null,
                ogImageUrl: original.ogImageUrl,
                storeId,
            },
        });

        // 2. Create attributes and attribute values
        // Build a map from old attributeValue ID → new attributeValue ID
        const attributeValueIdMap = new Map<string, string>();

        for (const attr of original.attributes) {
            const createdAttr = await tx.productAttribute.create({
                data: {
                    name: attr.name,
                    type: attr.type,
                    productId: createdProduct.id,
                    // Same store, same attribute concept as the original — reuse its
                    // definitionId directly rather than re-resolving by name.
                    definitionId: attr.definitionId,
                    values: {
                        create: attr.values.map((v) => ({ value: v.value })),
                    },
                },
                include: { values: true },
            });

            // Map old value IDs to new value IDs by position
            attr.values.forEach((oldVal, idx) => {
                const newVal = createdAttr.values[idx];
                if (newVal) attributeValueIdMap.set(oldVal.id, newVal.id);
            });
        }

        // 3. Create variants
        for (const variant of original.variants) {
            const createdVariant = await tx.productVariant.create({
                data: {
                    sku: `${variant.sku}-copia`,
                    price: variant.price,
                    cost: variant.cost,
                    barcode: variant.barcode,
                    productId: createdProduct.id,
                    storeId,
                    trackInventory: variant.trackInventory,
                },
            });

            // Link to new attribute values
            const newAttributeValueIds = variant.attributeValues
                .map((av) => attributeValueIdMap.get(av.attributeValueId))
                .filter((id): id is string => id !== undefined);

            if (newAttributeValueIds.length > 0) {
                await tx.variantAttributeValue.createMany({
                    data: newAttributeValueIds.map((attributeValueId) => ({
                        variantId: createdVariant.id,
                        attributeValueId,
                    })),
                });
            }

            // Create inventory entries at 0, only for the branches where the original already has stock
            const originalInventory = variant.inventory.filter((inv) => activeBranchIds.has(inv.branchId));
            if (originalInventory.length > 0) {
                await tx.variantInventory.createMany({
                    data: originalInventory.map((inv) => ({
                        variantId: createdVariant.id,
                        branchId: inv.branchId,
                        quantity: 0,
                        lowStockThreshold: inv.lowStockThreshold ?? LOW_STOCK_DEFAULT_THRESHOLD,
                    })),
                });
            }
        }

        // 4. Create images (reuse same URLs)
        if (original.images.length > 0) {
            await tx.productImage.createMany({
                data: original.images.map((img) => ({
                    productId: createdProduct.id,
                    url: img.url,
                    altText: img.altText,
                    position: img.position,
                    isPrimary: img.isPrimary,
                })),
            });
        }

        // 5. Clone digital or physical product data
        if (original.isDigital && original.digitalProduct) {
            await tx.digitalProduct.create({
                data: {
                    productId: createdProduct.id,
                    downloadUrl: original.digitalProduct.downloadUrl,
                    fileName: original.digitalProduct.fileName,
                    fileType: original.digitalProduct.fileType,
                    fileSize: original.digitalProduct.fileSize,
                    downloadLimit: original.digitalProduct.downloadLimit,
                    downloadCount: 0,
                },
            });
        } else if (!original.isDigital && original.physicalProduct) {
            await tx.physicalProduct.create({
                data: {
                    productId: createdProduct.id,
                    weight: original.physicalProduct.weight,
                    weightUnit: original.physicalProduct.weightUnit,
                    width: original.physicalProduct.width,
                    widthUnit: original.physicalProduct.widthUnit,
                    height: original.physicalProduct.height,
                    heightUnit: original.physicalProduct.heightUnit,
                    depth: original.physicalProduct.depth,
                    depthUnit: original.physicalProduct.depthUnit,
                },
            });
        }

        return createdProduct;
    });

    return { id: newProduct.id, name: newProduct.name };
}
