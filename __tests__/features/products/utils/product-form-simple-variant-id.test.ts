/**
 * Simple product variant id Tests
 *
 * The edit form of a simple product has to send the id of its variant when it saves, so editing
 * the sku does not make the server treat it as a new variant (which archived the old one and put the
 * whole stock in the main branch).
 */

import { describe, it, expect } from 'bun:test';

import { CREATE_PRODUCT_INITIAL_VALUES } from '@/features/products/constants/create-product-form';
import type { CreateProductFormState } from '@/features/products/types';
import type { ProductForEdit } from '@/features/products/types/edit-product-form.types';
import { mapFormStateToUpdateInput } from '@/features/products/utils/map-form-state-to-update-input';
import { mapProductToFormState } from '@/features/products/utils/map-product-to-form-state';

function productForEdit(overrides: Partial<ProductForEdit> = {}): ProductForEdit {
  return {
    id: 'p1',
    name: 'Agua Mineral 500ml',
    description: null,
    slug: 'agua-mineral',
    brand: null,
    status: 'ACTIVE',
    isDigital: false,
    isFeatured: false,
    isNew: false,
    allowPromotions: true,
    trackInventory: true,
    tracksExpiry: false,
    attributes: [],
    images: [],
    digitalProduct: null,
    physicalProduct: null,
    variants: [
      {
        id: 'variant-1',
        sku: 'KSK-AGUA-001',
        price: 900,
        barcode: null,
        trackInventory: true,
        attributeValues: [],
        totalStock: 8,
        inventory: [
          { branchId: 'b1', quantity: 5 },
          { branchId: 'b2', quantity: 3 },
        ],
      },
    ],
    ...overrides,
  } as unknown as ProductForEdit;
}

describe('mapProductToFormState: the id of the variant of a simple product', () => {
  it('keeps the id of its only variant, apart from the fields that are edited', () => {
    const state = mapProductToFormState(productForEdit());

    expect(state.variants.hasVariants).toBe(false);
    expect(state.variants.existingSimpleVariantId).toBe('variant-1');
  });

  it('has no simple variant id for a product with variants', () => {
    const state = mapProductToFormState(
      productForEdit({
        attributes: [{ id: 'a1', name: 'Tamaño', type: 'TEXT', values: [{ id: 'av1', value: 'Chico' }] }] as unknown as ProductForEdit['attributes'],
      }),
    );

    expect(state.variants.hasVariants).toBe(true);
    expect(state.variants.existingSimpleVariantId).toBeUndefined();
  });
});

describe('mapFormStateToUpdateInput: the variant of a simple product', () => {
  const baseState = (): CreateProductFormState => ({
    ...CREATE_PRODUCT_INITIAL_VALUES,
    basicInfo: { ...CREATE_PRODUCT_INITIAL_VALUES.basicInfo, name: 'Agua Mineral 500ml' },
  });

  it('sends its id, so editing the sku keeps the same variant', () => {
    const state = baseState();
    state.variants = {
      ...state.variants,
      simpleVariant: { price: 900, stock: 8, sku: 'KSK-AGUA-NUEVO', barcode: '' },
      existingSimpleVariantId: 'variant-1',
    };

    const input = mapFormStateToUpdateInput(state);

    expect(input.variants).toHaveLength(1);
    expect(input.variants?.[0].id).toBe('variant-1');
    expect(input.variants?.[0].sku).toBe('KSK-AGUA-NUEVO');
  });

  it('sends no id when the product has no variant yet', () => {
    const state = baseState();
    state.variants = { ...state.variants, simpleVariant: { price: 900, stock: 0, sku: 'KSK-NUEVO', barcode: '' } };

    const input = mapFormStateToUpdateInput(state);

    expect(input.variants?.[0].id).toBeUndefined();
  });
});
