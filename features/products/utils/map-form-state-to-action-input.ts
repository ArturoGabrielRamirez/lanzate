/**
 * Form State to Action Input Mapper
 *
 * Maps the multi-step form state structure to the CreateFullProductInput
 * expected by the createProductAction server action.
 */

import type {
  CreateProductFormState,
} from "@/features/products/types";
import type {
  CreateFullProductInput,
  AttributeInput,
  VariantInput,
  ImageInput,
  InitialBatchFormData,
  InitialBatchInput,
} from "@/features/products/types";

/**
 * Maps form state to the CreateFullProductInput expected by createProductAction
 *
 * Transforms the multi-step form state (organized by step) into the flat
 * action input structure. Handles:
 * - Mapping options to AttributeInput[]
 * - Mapping variants to VariantInput[] (filtering enabled, auto-generating SKU)
 * - Mapping images to ImageInput[], including non-destructive cropCoords when present
 * - Attaching physical/digital fields to the single implicit variant of a
 *   simple product (real variants get them later, per variant, after creation)
 * - Merging configuration flags into basicInfo
 * - Products that track expiry (A9): each variant carries its initial lote
 *   instead of `initialStock` (its stock is that lote). A simple product sends
 *   the configuration's lote; a product with variants, each variant's lote with
 *   its own stock as quantity — never the configuration's, which is left over
 *   from simple mode and would land on the first variant.
 *
 * @param values - The complete form state from all steps
 * @param storeId - The store ID to create the product in
 * @returns The CreateFullProductInput for the server action
 */
export function mapFormStateToActionInput(
  values: CreateProductFormState,
  storeId: string
): CreateFullProductInput {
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

  // Physical/digital fields are always attached to the variant, never to the
  // product — the single implicit variant of a simple product gets them from
  // the wizard's type-specific step; real variants get them later, per variant,
  // on the variant detail page (so they start out unset here).
  const physicalFields =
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
      : {};

  const digitalFields =
    configurations.isDigital && configurations.digital
      ? {
          downloadUrl: configurations.digital.downloadUrl,
          fileName: configurations.digital.fileName,
          fileType: configurations.digital.fileType,
          fileSize: configurations.digital.fileSize,
          downloadLimit: configurations.digital.downloadLimit ?? undefined,
        }
      : {};

  const tracksExpiry = !configurations.isDigital && configurations.tracksExpiry;

  // Map variants
  const variantInputs: VariantInput[] = variants.hasVariants
    ? variants.variants
      .map((v) => {
        // RHF's useWatch (via useFormStepSync) returns raw, uncoerced input
        // values — v.stock can be the string "50" here despite its number|null
        // type, since Yup only casts at submit time, never on every keystroke.
        // VariantInventory.quantity is a strict Prisma Int, so an uncoerced
        // string throws PrismaClientValidationError at save time.
        const stock = v.stock != null ? Number(v.stock) : undefined;
        const initialBatch = tracksExpiry && v.trackInventory
          ? toInitialBatchInput(v.initialBatch, stock)
          : undefined;
        return {
          sku: v.sku || `SKU-${v.id.slice(0, 8).toUpperCase()}`,
          price: v.price,
          ...(tracksExpiry ? { initialBatch } : { initialStock: stock }),
          trackInventory: v.trackInventory,
          attributeValueIds: v.attributeValueIds,
        };
      })
    : [
        {
          sku: variants.simpleVariant.sku || `SKU-${Date.now()}`,
          price: variants.simpleVariant.price ?? 0,
          barcode: variants.simpleVariant.barcode || undefined,
          // The simple product's "Stock ilimitado" is its hidden variant's, like any
          // variant's (sales-bajo-restock-untracked.md) — never the product's
          trackInventory: configurations.trackInventory,
          ...(tracksExpiry
            ? {
                initialBatch: configurations.trackInventory
                  ? toInitialBatchInput(configurations.initialBatch, configurations.initialBatch?.quantity)
                  : undefined,
              }
            : { initialStock: variants.simpleVariant.stock != null ? Number(variants.simpleVariant.stock) : undefined }),
          ...physicalFields,
          ...digitalFields,
        },
      ];

  // Map images — only include successfully uploaded items (with public Supabase URLs).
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

  // Build basic info with configuration flags
  const actionInput: CreateFullProductInput = {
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
      // Always on: "Stock ilimitado" is decided per variant (see the simple variant above)
      trackInventory: true,
      tracksExpiry: configurations.tracksExpiry || undefined,
      seoTitle: basicInfo.seoTitle || undefined,
      seoDescription: basicInfo.seoDescription || undefined,
      urlSlug: basicInfo.urlSlug || undefined,
      ogImageUrl: basicInfo.ogImageUrl || undefined,
    },
    storeId,
    // The opening stock typed in the form goes to the chosen branch (the main one when none is picked)
    ...(configurations.initialStockBranchId && !tracksExpiry ? { initialStockBranchId: configurations.initialStockBranchId } : {}),
    attributes: attributes.length > 0 ? attributes : undefined,
    variants: variantInputs.length > 0 ? variantInputs : undefined,
    images: images.length > 0 ? images : undefined,
  };

  return actionInput;
}

/**
 * A form lote → the action's initial lote, or undefined while it is incomplete
 * or there is nothing to put in it (the step validation asks for it before submit).
 */
function toInitialBatchInput(
  batch: InitialBatchFormData | null,
  quantity: number | string | null | undefined
): InitialBatchInput | undefined {
  const units = quantity != null ? Number(quantity) : 0;
  if (!batch?.branchId || !batch.expiryDate || !(units > 0)) return undefined;
  return {
    branchId: batch.branchId,
    quantity: units,
    expiryDate: new Date(batch.expiryDate),
    batchCode: batch.batchCode?.trim() || null,
  };
}
