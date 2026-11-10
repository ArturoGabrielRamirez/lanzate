/**
 * Product to Form State Mapper (Reverse Mapper)
 *
 * Maps a ProductForEdit (fetched from DB) into CreateProductFormState
 * to initialize the edit form with existing product data.
 */

import type { MediaItem } from '@/features/global/types/media.types';
import { CREATE_PRODUCT_INITIAL_VALUES } from '@/features/products/constants/create-product-form';
import type {
  CreateProductFormState,
  CreateProductOption,
  CreateProductVariantForm,
  CreateProductDigitalConfig,
  CreateProductPhysicalConfig,
  CreateProductSimpleVariant,
} from '@/features/products/types';
import type { ProductForEdit } from '@/features/products/types/edit-product-form.types';
import { findMissingCombinationKeys } from '@/features/products/utils/generate-variant-combinations';

import type { ProductImage } from '@prisma/client';

/**
 * Derives CropCoords from a ProductImage's five nullable float columns.
 * Returns null when any column is null (legacy image → display as-is).
 */
function extractCropCoords(
  img: ProductImage,
): MediaItem['cropCoords'] {
  const { cropX, cropY, cropWidth, cropHeight, cropScale } = img;
  if (
    cropX == null ||
    cropY == null ||
    cropWidth == null ||
    cropHeight == null ||
    cropScale == null
  ) {
    return null;
  }
  return { x: cropX, y: cropY, width: cropWidth, height: cropHeight, scale: cropScale };
}

/**
 * Maps a ProductForEdit into the multi-step form state for editing.
 *
 * @param product - Full product with attributeValues on variants (from getProductForEditData)
 * @returns CreateProductFormState initialized with the product's current values
 */
export function mapProductToFormState(product: ProductForEdit): CreateProductFormState {
  const { attributes, variants, images, digitalProduct, physicalProduct } = product;

  // A product has variants if it has attributes (options) and more than one variant
  // OR if it has attributes with values (even with a single variant)
  const hasVariants = attributes.length > 0;

  // "Stock ilimitado" lives on each variant, the hidden one of a simple product
  // included (sales-bajo-restock-untracked.md). A product saved before that
  // could have it on the product instead: either one off reads as unlimited.
  const isVariantTracked = (variantTrackInventory: boolean) => product.trackInventory && variantTrackInventory;
  const simpleTracksStock = isVariantTracked(variants[0]?.trackInventory ?? true);

  // Build lookup: attributeValueId → display text
  const valueTextById: Record<string, string> = {};
  for (const attr of attributes) {
    for (const v of attr.values) {
      valueTextById[v.id] = v.value;
    }
  }

  // Map attributes → options
  const options: CreateProductOption[] = attributes.map((attr) => ({
    id: attr.id,
    name: attr.name,
    type: attr.type,
    values: attr.values.map((v) => ({ id: v.id, value: v.value })),
  }));

  // Map variants → form variants (only when hasVariants)
  const mappedVariants: CreateProductVariantForm[] = hasVariants
    ? variants.map((v) => {
        const attrValueIds = v.attributeValues.map((av) => av.attributeValueId);
        const combination = attrValueIds.map((id) => valueTextById[id] ?? id).join(' / ');
        return {
          id: v.id,
          sku: v.sku,
          price: v.price,
          stock: null, // per-branch, not on the variant record — see CreateProductVariantForm
          totalStock: v.totalStock, // display-only; never fed back into the save path
          trackInventory: isVariantTracked(v.trackInventory),
          attributeValueIds: attrValueIds,
          attributeCombination: combination,
          // Edited later, per variant, on the variant detail page — not reconstructed here.
          physical: null,
          digital: null,
          // Lotes are managed from Operaciones → Vencimientos once the product
          // exists — not reconstructed into the edit form.
          initialBatch: null,
        };
      })
    : [];

  // Simple variant (no options). `stock` starts null ("untouched") like the
  // variant rows: seeding it with totalStock made every save collapse the stock
  // of all branches into the main one (sales-full-audit-2026-10-28.md, C5).
  const defaultSimple = CREATE_PRODUCT_INITIAL_VALUES.variants.simpleVariant;
  const simpleVariant: CreateProductSimpleVariant =
    !hasVariants && variants[0]
      ? {
          id: variants[0].id,
          price: variants[0].price,
          stock: null,
          totalStock: variants[0].totalStock,
          sku: variants[0].sku,
          barcode: variants[0].barcode ?? '',
        }
      : defaultSimple;

  // Map ProductImage[] → MediaItem[] with status 'uploaded'.
  // Existing crop coordinates are preserved on the MediaItem so the re-crop dialog
  // can pre-populate with the current crop and the mapper includes them on next save.
  const mediaItems: MediaItem[] = images.map((img) => ({
    id: img.id,
    url: img.url,
    altText: img.altText ?? undefined,
    position: img.position,
    isPrimary: img.isPrimary,
    status: 'uploaded' as const,
    cropCoords: extractCropCoords(img),
  }));

  // Map digital config
  const digital: CreateProductDigitalConfig | null = digitalProduct
    ? {
        downloadUrl: digitalProduct.downloadUrl,
        fileName: digitalProduct.fileName,
        fileType: digitalProduct.fileType,
        fileSize: digitalProduct.fileSize,
        downloadLimit: digitalProduct.downloadLimit ?? null,
      }
    : null;

  // Map physical config (PhysicalProduct uses Float, not Decimal — no .toNumber() needed)
  const defaultPhysical = CREATE_PRODUCT_INITIAL_VALUES.configurations.physical!;
  const physical: CreateProductPhysicalConfig = physicalProduct
    ? {
        weight: physicalProduct.weight ?? null,
        weightUnit: (physicalProduct.weightUnit as CreateProductPhysicalConfig['weightUnit']) ?? 'kg',
        width: physicalProduct.width ?? null,
        widthUnit: (physicalProduct.widthUnit as CreateProductPhysicalConfig['widthUnit']) ?? 'cm',
        height: physicalProduct.height ?? null,
        heightUnit: (physicalProduct.heightUnit as CreateProductPhysicalConfig['heightUnit']) ?? 'cm',
        depth: physicalProduct.depth ?? null,
        depthUnit: (physicalProduct.depthUnit as CreateProductPhysicalConfig['depthUnit']) ?? 'cm',
      }
    : defaultPhysical;

  return {
    basicInfo: {
      name: product.name,
      description: product.description ?? undefined,
      slug: product.slug,
      brand: product.brand ?? undefined,
      status: product.status,
      isDigital: product.isDigital,
      isFeatured: product.isFeatured,
      isNew: product.isNew,
      allowPromotions: product.allowPromotions,
      trackInventory: hasVariants ? product.trackInventory : simpleTracksStock,
      tracksExpiry: product.tracksExpiry,
      seoTitle: product.seoTitle ?? undefined,
      seoDescription: product.seoDescription ?? undefined,
      urlSlug: product.urlSlug ?? undefined,
      ogImageUrl: product.ogImageUrl ?? undefined,
    },
    media: {
      images: mediaItems,
      originalImageUrls: images.map((img) => img.url),
    },
    variants: {
      hasVariants,
      options,
      variants: mappedVariants,
      // The variants may be only some of the product of the options (one added on its own, one deleted):
      // the rest stay out, so they do not appear the first time an option is edited
      removedCombinations: hasVariants ? findMissingCombinationKeys(options, mappedVariants) : [],
      simpleVariant,
    },
    configurations: {
      isDigital: product.isDigital,
      trackInventory: hasVariants ? product.trackInventory : simpleTracksStock,
      isFeatured: product.isFeatured,
      isNew: product.isNew,
      allowPromotions: product.allowPromotions,
      tracksExpiry: product.tracksExpiry ?? false,
      initialBatch: null,
      initialStockBranchId: null,
      digital,
      physical,
    },
  };
}
