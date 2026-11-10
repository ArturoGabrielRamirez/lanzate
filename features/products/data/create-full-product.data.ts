import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { createVariantInitialBatchData } from '@/features/products/data/create-variant-initial-batch.data';
import type { CreateFullProductInput, ProductWithAllRelations } from '@/features/products/types/product.types';
import { assertBranchesOpen } from '@/features/products/utils/assert-branches-open';
import { resolveAttributeDefinition } from '@/features/products/utils/resolve-attribute-definition';
import { lockOpenStoreBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Create Full Product Data Function
 *
 * Creates a product with all its related data (variants, attributes, images, digital info)
 * within a single database transaction.
 *
 * Opening stock:
 * - products without expiry: `initialStock` at `initialStockBranchId` (the main branch when absent), plus any explicit
 *   `inventory` rows;
 * - products that track expiry (A9): only each variant's `initialBatch` — the lote
 *   and the stock of its branch are created together, here, so stock equals
 *   SUM(lots). `initialStock` and `inventory` are ignored: stock without a lote
 *   is exactly what A9 duplicated.
 */
export async function createFullProductData(
    input: CreateFullProductInput
): Promise<ProductWithAllRelations> {
    const tracksExpiry = input.basicInfo.tracksExpiry ?? false;

    // An unlimited product never deducts, so its initial lotes would freeze —
    // the form forces tracked stock when vencimiento is on; this is the server
    // side (sales-full-audit-2026-10-28.md, M14)
    if (tracksExpiry && input.basicInfo.trackInventory === false && (input.variants ?? []).some((v) => v.initialBatch)) {
        throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNLIMITED_STOCK_WITH_LOTS);
    }

    // "Stock ilimitado" lives on each variant (sales-bajo-restock-untracked.md):
    // the product is always saved as tracked, and a caller that still sends the
    // product as unlimited gets every variant unlimited instead
    const productUnlimited = input.basicInfo.trackInventory === false;

    const product = await prisma.$transaction(async (tx) => {
        // 0. Every initial lote goes to a live branch of this store, and the
        // initial stock to the chosen (or main) one. The store's branches are locked
        // FOR KEY SHARE first and the open ones read under that lock, before
        // anything else (the stock lock order, lock-branches-for-stock.data.ts):
        // a branch close that commits in the middle can't leave the stock or
        // the lote in a closed branch (sales-bajo-sale-branch-locks.md).
        const batchBranchIds = tracksExpiry
            ? [...new Set((input.variants ?? []).flatMap((v) => (v.initialBatch ? [v.initialBatch.branchId] : [])))]
            : [];
        const writesInitialStock = !tracksExpiry && (input.variants ?? []).some((v) => v.initialStock != null);
        // The stock rows a caller names itself (`inventory`) are checked like a lote's branch: they must be open
        // branches of THIS store (R-66: they were written to whatever id came, even another store's branch)
        const explicitStockBranchIds = tracksExpiry ? [] : [...new Set((input.inventory ?? []).map((inv) => inv.branchId))];
        let stockBranchId: string | null = null;
        if (batchBranchIds.length > 0 || writesInitialStock || explicitStockBranchIds.length > 0) {
            const openBranches = await lockOpenStoreBranchesForStockData(tx, input.storeId);
            const openBranchIds = new Set(openBranches.map((branch) => branch.id));
            if (batchBranchIds.some((id) => !openBranchIds.has(id))) throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
            assertBranchesOpen(openBranches, explicitStockBranchIds);
            // The opening stock typed in the form (no lotes) goes to one branch: the chosen one, which must be
            // open in this store, or the main one when none was chosen
            if (input.initialStockBranchId && writesInitialStock && !openBranchIds.has(input.initialStockBranchId)) {
                throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
            }
            stockBranchId = input.initialStockBranchId || (openBranches.find((branch) => branch.isMain)?.id ?? null);
        }

        // 1. Create the base product
        const createdProduct = await tx.product.create({
            data: {
                name: input.basicInfo.name,
                description: input.basicInfo.description,
                slug: input.basicInfo.slug,
                brand: input.basicInfo.brand,
                status: input.basicInfo.status ?? 'DRAFT',
                isDigital: input.basicInfo.isDigital ?? false,
                isFeatured: input.basicInfo.isFeatured ?? false,
                isNew: input.basicInfo.isNew ?? false,
                allowPromotions: input.basicInfo.allowPromotions ?? true,
                trackInventory: true,
                tracksExpiry: input.basicInfo.tracksExpiry ?? false,
                seoTitle: input.basicInfo.seoTitle,
                seoDescription: input.basicInfo.seoDescription,
                urlSlug: input.basicInfo.urlSlug,
                ogImageUrl: input.basicInfo.ogImageUrl,
                storeId: input.storeId,
            },
        });

        // 2. Create attributes and their values
        if (input.attributes && input.attributes.length > 0) {
            for (const attr of input.attributes) {
                const definition = await resolveAttributeDefinition(tx, input.storeId, attr.name, attr.type);
                await tx.productAttribute.create({
                    data: {
                        name: definition.name,
                        type: definition.type,
                        productId: createdProduct.id,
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

        // 3. Create variants
        if (input.variants && input.variants.length > 0) {
            for (const variant of input.variants) {
                const createdVariant = await tx.productVariant.create({
                    data: {
                        sku: variant.sku,
                        price: variant.price,
                        cost: variant.cost,
                        barcode: variant.barcode,
                        productId: createdProduct.id,
                        storeId: input.storeId,
                        trackInventory: !productUnlimited && (variant.trackInventory ?? true),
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
                    },
                });

                // Link variant to attribute values if provided
                if (variant.attributeValueIds && variant.attributeValueIds.length > 0) {
                    await tx.variantAttributeValue.createMany({
                        data: variant.attributeValueIds.map((attributeValueId) => ({
                            variantId: createdVariant.id,
                            attributeValueId,
                        })),
                    });
                }

                // An unlimited variant has no stock rows, even if a number came along
                if (!createdVariant.trackInventory) continue;

                // Expiry-tracked: the opening stock is the initial lote, at its branch (A9).
                // A variant with unlimited stock has no lots.
                if (tracksExpiry) {
                    if (variant.initialBatch && (variant.trackInventory ?? true)) {
                        await createVariantInitialBatchData(tx, {
                            storeId: input.storeId,
                            productId: createdProduct.id,
                            variantId: createdVariant.id,
                            batch: variant.initialBatch,
                        });
                    }
                    continue;
                }

                // Opening stock at the chosen (or main) branch, read under the branch lock (step 0)
                if (variant.initialStock != null) {
                    if (stockBranchId) {
                        await tx.variantInventory.create({
                            data: {
                                variantId: createdVariant.id,
                                branchId: stockBranchId,
                                quantity: variant.initialStock,
                                lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD,
                            },
                        });
                    }
                }

                // Create inventory entries from explicit inventory input
                if (input.inventory) {
                    const variantInventory = input.inventory.filter(
                        (inv) => inv.variantSku === variant.sku
                    );
                    for (const inv of variantInventory) {
                        await tx.variantInventory.create({
                            data: {
                                variantId: createdVariant.id,
                                branchId: inv.branchId,
                                quantity: inv.quantity,
                                lowStockThreshold: inv.lowStockThreshold ?? LOW_STOCK_DEFAULT_THRESHOLD,
                            },
                        });
                    }
                }
            }
        }

        // 4. Create images — persist crop coordinates when provided
        if (input.images && input.images.length > 0) {
            await tx.productImage.createMany({
                data: input.images.map((img) => ({
                    productId: createdProduct.id,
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

        // 5. Create digital product data if applicable
        if (input.basicInfo.isDigital && input.digitalProduct) {
            await tx.digitalProduct.create({
                data: {
                    productId: createdProduct.id,
                    downloadUrl: input.digitalProduct.downloadUrl,
                    fileName: input.digitalProduct.fileName,
                    fileType: input.digitalProduct.fileType,
                    fileSize: input.digitalProduct.fileSize,
                    downloadLimit: input.digitalProduct.downloadLimit,
                    downloadCount: 0,
                },
            });
        }

        // 6. Create physical product data if applicable
        if (!input.basicInfo.isDigital && input.physicalProduct) {
            await tx.physicalProduct.create({
                data: {
                    productId: createdProduct.id,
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

        return createdProduct;
    });

    // Fetch and return the complete product with all relations
    const completeProduct = await prisma.product.findUnique({
        where: { id: product.id },
        include: {
            variants: {
                orderBy: { createdAt: 'asc' },
                include: {
                    // Lets the client match a created variant back to its
                    // form-local counterpart (by attribute value ids).
                    attributeValues: {
                        select: { attributeValueId: true },
                    },
                },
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
