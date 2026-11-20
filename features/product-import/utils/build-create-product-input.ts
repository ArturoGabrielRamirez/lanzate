import { IMPORT_LENGTH_UNIT, IMPORT_WEIGHT_UNIT } from '@/features/product-import/constants/product-import.constants';
import type { ImportDraftProduct } from '@/features/product-import/types/product-import.types';
import type { AttributeInput, CreateFullProductInput, VariantInput } from '@/features/products/types/product.types';

/**
 * Turns an imported product into the input the product form sends, so the import creates products through
 * the same path (limits, attribute definitions, branch locks). Products arrive as DRAFT with tracked stock:
 * the opening stock goes to `stockBranchId`.
 *
 * Every option becomes a TEXT attribute; a value repeated with another case ("Azul"/"azul") is one value.
 */
export function buildCreateProductInput(
  draft: ImportDraftProduct,
  storeId: string,
  stockBranchId: string
): CreateFullProductInput {
  const valuesByOption = draft.optionNames.map(() => new Map<string, { id: string; value: string }>());

  for (const variant of draft.variants) {
    variant.optionValues.forEach((value, position) => {
      const key = value.toLowerCase();
      if (!valuesByOption[position].has(key)) {
        valuesByOption[position].set(key, { id: crypto.randomUUID(), value });
      }
    });
  }

  const attributes: AttributeInput[] = draft.optionNames.map((name, position) => ({
    name,
    type: 'TEXT',
    values: [...valuesByOption[position].values()],
  }));

  const variants: VariantInput[] = draft.variants.map((variant) => {
    // An unlimited variant has no stock row: it is sent without opening stock and with tracking off
    const input: VariantInput = variant.unlimitedStock
      ? { sku: variant.sku, price: variant.price, trackInventory: false }
      : { sku: variant.sku, price: variant.price, initialStock: variant.stock, trackInventory: true };
    if (variant.cost !== null) input.cost = variant.cost;
    if (variant.barcode !== null) input.barcode = variant.barcode;
    if (draft.optionNames.length > 0) {
      input.attributeValueIds = variant.optionValues.map(
        (value, position) => valuesByOption[position].get(value.toLowerCase())?.id as string
      );
    }
    if (variant.weight !== null) {
      input.weight = variant.weight;
      input.weightUnit = IMPORT_WEIGHT_UNIT;
    }
    if (variant.width !== null) {
      input.width = variant.width;
      input.widthUnit = IMPORT_LENGTH_UNIT;
    }
    if (variant.height !== null) {
      input.height = variant.height;
      input.heightUnit = IMPORT_LENGTH_UNIT;
    }
    if (variant.depth !== null) {
      input.depth = variant.depth;
      input.depthUnit = IMPORT_LENGTH_UNIT;
    }
    return input;
  });

  return {
    basicInfo: {
      name: draft.name,
      slug: draft.slug,
      ...(draft.description !== null ? { description: draft.description } : {}),
      ...(draft.brand !== null ? { brand: draft.brand } : {}),
      status: 'DRAFT',
      trackInventory: true,
    } as CreateFullProductInput['basicInfo'],
    storeId,
    initialStockBranchId: stockBranchId,
    ...(attributes.length > 0 ? { attributes } : {}),
    variants,
  };
}
