/**
 * Form State to Update Input Mapper
 *
 * Maps the multi-step form state structure to UpdateFullProductInput
 * for the updateProductAction server action.
 *
 * Similar to mapFormStateToActionInput but targets UpdateFullProductInput:
 * all fields are optional and there is no storeId.
 */

import type { CreateProductFormState } from '@/features/products/types';
import type {
  UpdateFullProductInput,
  AttributeInput,
  VariantInput,
  ImageInput,
} from '@/features/products/types';

/**
 * Maps form state to UpdateFullProductInput for the updateProductAction.
 *
 * @param values - The complete form state from all steps
 * @returns UpdateFullProductInput ready for the server action
 */
export function mapFormStateToUpdateInput(values: CreateProductFormState): UpdateFullProductInput {
  const { basicInfo, media, variants, configurations } = values;

  // Map attributes from options
  const attributes: AttributeInput[] = variants.hasVariants
    ? variants.options
        .filter((opt) => opt.name && opt.values.length > 0)
        .map((opt) => ({
          name: opt.name,
          type: opt.type,
          values: opt.values.map((v) => ({ id: v.id, value: v.value })),
        }))
    : [];

  // Map variants
  const variantInputs: VariantInput[] = variants.hasVariants
    ? variants.variants.map((v) => ({
        id: v.id,
        sku: v.sku || `SKU-${v.id.slice(0, 8).toUpperCase()}`,
        price: v.price,
        // RHF's useWatch (via useFormStepSync) returns raw, uncoerced input
        // values — v.stock can be the string "50" here despite its number|null
        // type, since Yup only casts at submit time, never on every keystroke.
        // VariantInventory.quantity is a strict Prisma Int, so an uncoerced
        // string throws PrismaClientValidationError at save time.
        initialStock: v.stock != null ? Number(v.stock) : undefined,
        trackInventory: v.trackInventory,
        attributeValueIds: v.attributeValueIds,
      }))
    : [
        {
          // The id lets the save find this variant when its sku was edited (see findExistingVariant)
          id: variants.simpleVariant.id,
          sku: variants.simpleVariant.sku || `SKU-${Date.now()}`,
          price: variants.simpleVariant.price ?? 0,
          barcode: variants.simpleVariant.barcode || undefined,
          initialStock: variants.simpleVariant.stock != null ? Number(variants.simpleVariant.stock) : undefined,
          // The simple variant counts its stock exactly when the product does. Without the flag the
          // save never cleared its stock rows going to "stock ilimitado" (a variant only does it when
          // it arrives as `false`), and the old quantity came back when the product counted again.
          trackInventory: configurations.trackInventory,
        },
      ];

  // Map images — only include successfully uploaded items.
  // cropCoords carries through from the re-crop dialog so the data layer can persist
  // the five float columns (cropX/Y/Width/Height/Scale) on ProductImage.
  const images: ImageInput[] = media.images
    .filter((img) => img.status === 'uploaded')
    .map((img) => ({
      url: img.url,
      altText: img.altText ?? '',
      position: img.position,
      isPrimary: img.isPrimary,
      cropCoords: img.cropCoords ?? null,
    }));

  // Map physical product config
  const physicalProduct =
    !configurations.isDigital && configurations.physical
      ? {
          weight: configurations.physical.weight ?? undefined,
          weightUnit: configurations.physical.weightUnit,
          width: configurations.physical.width ?? undefined,
          widthUnit: configurations.physical.widthUnit,
          height: configurations.physical.height ?? undefined,
          heightUnit: configurations.physical.heightUnit,
          depth: configurations.physical.depth ?? undefined,
          depthUnit: configurations.physical.depthUnit,
        }
      : undefined;

  return {
    basicInfo: {
      name: basicInfo.name,
      description: basicInfo.description,
      slug: basicInfo.slug,
      brand: basicInfo.brand,
      status: basicInfo.status,
      isDigital: configurations.isDigital,
      isFeatured: configurations.isFeatured,
      isNew: configurations.isNew,
      allowPromotions: configurations.allowPromotions,
      trackInventory: configurations.trackInventory,
      seoTitle: basicInfo.seoTitle || undefined,
      seoDescription: basicInfo.seoDescription || undefined,
      urlSlug: basicInfo.urlSlug || undefined,
      ogImageUrl: basicInfo.ogImageUrl || undefined,
    },
    attributes: attributes.length > 0 ? attributes : [],
    variants: variantInputs,
    images: images.length > 0 ? images : undefined,
    digitalProduct:
      configurations.isDigital && configurations.digital
        ? {
            downloadUrl: configurations.digital.downloadUrl,
            fileName: configurations.digital.fileName,
            fileType: configurations.digital.fileType,
            fileSize: configurations.digital.fileSize,
            expirationDate: configurations.digital.expirationDate ?? undefined,
            downloadLimit: configurations.digital.downloadLimit ?? undefined,
          }
        : undefined,
    physicalProduct,
  };
}
