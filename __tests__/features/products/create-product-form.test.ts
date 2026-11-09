/**
 * Product Creation Form Tests
 *
 * These tests verify the core logic of the product creation multi-step form:
 * - Variant generation from product options (cartesian product)
 * - Form state mapping to server action input
 * - Digital product configuration mapping
 * - Initial form values structure
 *
 * Tests cover:
 * - generateVariantCombinations produces correct cartesian product of options
 * - mapFormStateToActionInput maps form state to CreateFullProductInput correctly
 * - Form submission maps variants with proper SKU auto-generation
 * - Digital product fields are included only when isDigital is true
 * - Empty options/images result in undefined (not empty arrays) in action input
 */

import { describe, it, expect } from 'bun:test';

import { CREATE_PRODUCT_INITIAL_VALUES } from '@/features/products/constants/create-product-form';
import { PRODUCT_DEFAULT_STATUS } from '@/features/products/constants/product-status.constants';
import type { CreateProductOption, CreateProductFormState } from '@/features/products/types';
import { generateVariantCombinations } from '@/features/products/utils/generate-variant-combinations';
import { mapFormStateToActionInput } from '@/features/products/utils/map-form-state-to-action-input';

describe('generateVariantCombinations', () => {
  it('should generate correct cartesian product from two options', () => {
    const options: CreateProductOption[] = [
      {
        id: 'opt-size',
        name: 'Talla',
        type: 'TEXT',
        values: [
          { id: 'val-s', value: 'S' },
          { id: 'val-m', value: 'M' },
        ],
      },
      {
        id: 'opt-color',
        name: 'Color',
        type: 'TEXT',
        values: [
          { id: 'val-red', value: 'Rojo' },
          { id: 'val-blue', value: 'Azul' },
        ],
      },
    ];

    const variants = generateVariantCombinations(options);

    // 2 sizes x 2 colors = 4 variants
    expect(variants).toHaveLength(4);

    // Check combination labels
    const combinations = variants.map((v) => v.attributeCombination);
    expect(combinations).toContain('S / Rojo');
    expect(combinations).toContain('S / Azul');
    expect(combinations).toContain('M / Rojo');
    expect(combinations).toContain('M / Azul');

    // Each variant should have correct attribute value IDs
    const sRedVariant = variants.find((v) => v.attributeCombination === 'S / Rojo');
    expect(sRedVariant?.attributeValueIds).toEqual(['val-s', 'val-red']);

    // All variants should have default values
    for (const variant of variants) {
      expect(variant.sku).toBe('');
      expect(variant.price).toBe(0);
      expect(variant.id).toBeTruthy();
    }
  });

  it('should return empty array when options have no values', () => {
    const options: CreateProductOption[] = [
      {
        id: 'opt-1',
        name: 'Talla',
        type: 'TEXT',
        values: [],
      },
    ];

    const variants = generateVariantCombinations(options);
    expect(variants).toHaveLength(0);
  });

  it('should return empty array when no options provided', () => {
    const variants = generateVariantCombinations([]);
    expect(variants).toHaveLength(0);
  });

  it('should handle single option with multiple values', () => {
    const options: CreateProductOption[] = [
      {
        id: 'opt-size',
        name: 'Talla',
        type: 'TEXT',
        values: [
          { id: 'val-s', value: 'S' },
          { id: 'val-m', value: 'M' },
          { id: 'val-l', value: 'L' },
        ],
      },
    ];

    const variants = generateVariantCombinations(options);
    expect(variants).toHaveLength(3);

    const combinations = variants.map((v) => v.attributeCombination);
    expect(combinations).toContain('S');
    expect(combinations).toContain('M');
    expect(combinations).toContain('L');
  });
});

describe('mapFormStateToActionInput', () => {
  const storeId = 'store-123';

  it('should map basic product without variants or images correctly', () => {
    const formState: CreateProductFormState = {
      ...CREATE_PRODUCT_INITIAL_VALUES,
      basicInfo: {
        ...CREATE_PRODUCT_INITIAL_VALUES.basicInfo,
        name: 'Mi Producto',
        description: 'Una descripcion',
        slug: 'mi-producto',
        brand: 'Mi Marca',
        status: 'DRAFT',
        seoTitle: '',
        seoDescription: '',
        urlSlug: '',
        ogImageUrl: '',
      },
    };

    const result = mapFormStateToActionInput(formState, storeId);

    expect(result.storeId).toBe(storeId);
    expect(result.basicInfo.name).toBe('Mi Producto');
    expect(result.basicInfo.slug).toBe('mi-producto');
    expect(result.basicInfo.brand).toBe('Mi Marca');
    expect(result.basicInfo.status).toBe('DRAFT');

    // Empty SEO fields should be undefined
    expect(result.basicInfo.seoTitle).toBeUndefined();
    expect(result.basicInfo.seoDescription).toBeUndefined();

    // A simple product has no attributes, images or digital product, but always carries its one
    // variant (priced at 0 and with a generated SKU until the form fills them in)
    expect(result.attributes).toBeUndefined();
    expect(result.images).toBeUndefined();
    expect(result.digitalProduct).toBeUndefined();
    expect(result.variants).toHaveLength(1);
    expect(result.variants?.[0].price).toBe(0);
    expect(result.variants?.[0].sku).toMatch(/^SKU-/);
  });

  it('should map form state with variants and attributes correctly', () => {
    const formState: CreateProductFormState = {
      ...CREATE_PRODUCT_INITIAL_VALUES,
      basicInfo: {
        ...CREATE_PRODUCT_INITIAL_VALUES.basicInfo,
        name: 'Camiseta',
        description: 'Camiseta deportiva',
        slug: 'camiseta',
        brand: '',
        status: 'ACTIVE',
        seoTitle: 'Camiseta SEO',
        seoDescription: '',
        urlSlug: '',
        ogImageUrl: '',
      },
      variants: {
        hasVariants: true,
        removedCombinations: [],
        options: [
          {
            id: 'opt-1',
            name: 'Talla',
            type: 'TEXT',
            values: [
              { id: 'val-1', value: 'S' },
              { id: 'val-2', value: 'M' },
            ],
          },
        ],
        variants: [
          {
            id: 'var-12345678-rest',
            sku: 'CAM-S',
            price: 29.99,
            stock: null,
            attributeValueIds: ['val-1'],
            attributeCombination: 'S',
            trackInventory: true,
            physical: null,
            digital: null,
            initialBatch: null,
          },
          {
            id: 'var-87654321-rest',
            sku: '',
            price: 29.99,
            stock: null,
            attributeValueIds: ['val-2'],
            attributeCombination: 'M',
            trackInventory: true,
            physical: null,
            digital: null,
            initialBatch: null,
          },
        ],
        simpleVariant: { price: null, stock: 0, barcode: '', sku: '' },
      },
    };

    const result = mapFormStateToActionInput(formState, storeId);

    // Attributes should be mapped
    expect(result.attributes).toHaveLength(1);
    expect(result.attributes![0].name).toBe('Talla');
    expect(result.attributes![0].values).toEqual([{ id: 'val-1', value: 'S' }, { id: 'val-2', value: 'M' }]);

    // Variants should be mapped (both enabled)
    expect(result.variants).toHaveLength(2);
    expect(result.variants![0].sku).toBe('CAM-S');
    expect(result.variants![0].price).toBe(29.99);

    // Second variant has no SKU, should get auto-generated
    expect(result.variants![1].sku).toContain('SKU-');

    // SEO title should be present when non-empty
    expect(result.basicInfo.seoTitle).toBe('Camiseta SEO');
  });

  it('should attach digital product configuration to the implicit variant when isDigital is true', () => {
    const formState: CreateProductFormState = {
      ...CREATE_PRODUCT_INITIAL_VALUES,
      basicInfo: {
        ...CREATE_PRODUCT_INITIAL_VALUES.basicInfo,
        name: 'Ebook',
        description: 'Un libro digital',
        slug: 'ebook',
        brand: '',
        status: 'DRAFT',
        seoTitle: '',
        seoDescription: '',
        urlSlug: '',
        ogImageUrl: '',
      },
      configurations: {
        isDigital: true,
        trackInventory: false,
        isFeatured: false,
        isNew: true,
        allowPromotions: true,
        tracksExpiry: false,
        initialBatch: null,
        initialStockBranchId: null,
        physical: null,
        digital: {
          downloadUrl: 'https://example.com/ebook.pdf',
          fileName: 'ebook.pdf',
          fileType: 'PDF',
          fileSize: 15.5,
          downloadLimit: 3,
        },
      },
    };

    const result = mapFormStateToActionInput(formState, storeId);

    expect(result.basicInfo.isDigital).toBe(true);
    // "Stock ilimitado" lives on the variant, never on the product (sales-bajo-restock-untracked.md)
    expect(result.basicInfo.trackInventory).toBe(true);
    expect(result.variants?.[0].trackInventory).toBe(false);
    expect(result.basicInfo.isNew).toBe(true);

    // No product-level digitalProduct/physicalProduct — data lives on the variant now
    expect(result.digitalProduct).toBeUndefined();
    expect(result.physicalProduct).toBeUndefined();

    expect(result.variants).toHaveLength(1);
    const variant = result.variants![0];
    expect(variant.downloadUrl).toBe('https://example.com/ebook.pdf');
    expect(variant.fileName).toBe('ebook.pdf');
    expect(variant.fileType).toBe('PDF');
    expect(variant.fileSize).toBe(15.5);
    expect(variant.downloadLimit).toBe(3);
  });

  it('should map all variants from the form to action input', () => {
    const formState: CreateProductFormState = {
      ...CREATE_PRODUCT_INITIAL_VALUES,
      basicInfo: {
        ...CREATE_PRODUCT_INITIAL_VALUES.basicInfo,
        name: 'Producto',
        description: '',
        slug: 'producto',
        brand: '',
        status: 'DRAFT',
        seoTitle: '',
        seoDescription: '',
        urlSlug: '',
        ogImageUrl: '',
      },
      variants: {
        hasVariants: true,
        removedCombinations: [],
        options: [
          {
            id: 'opt-1',
            name: 'Color',
            type: 'TEXT',
            values: [
              { id: 'val-1', value: 'Rojo' },
              { id: 'val-2', value: 'Azul' },
            ],
          },
        ],
        variants: [
          {
            id: 'var-11111111-rest',
            sku: 'RED-01',
            price: 50,
            stock: null,
            attributeValueIds: ['val-1'],
            attributeCombination: 'Rojo',
            trackInventory: true,
            physical: null,
            digital: null,
            initialBatch: null,
          },
          {
            id: 'var-22222222-rest',
            sku: 'BLU-01',
            price: 50,
            stock: null,
            attributeValueIds: ['val-2'],
            attributeCombination: 'Azul',
            trackInventory: true,
            physical: null,
            digital: null,
            initialBatch: null,
          },
        ],
        simpleVariant: { price: null, stock: 0, barcode: '', sku: '' },
      },
    };

    const result = mapFormStateToActionInput(formState, storeId);

    // Both variants should be included
    expect(result.variants).toHaveLength(2);
    expect(result.variants![0].sku).toBe('RED-01');
    expect(result.variants![1].sku).toBe('BLU-01');
  });

  it('should map images with position and primary flag', () => {
    const formState: CreateProductFormState = {
      ...CREATE_PRODUCT_INITIAL_VALUES,
      basicInfo: {
        ...CREATE_PRODUCT_INITIAL_VALUES.basicInfo,
        name: 'Producto con imagenes',
        description: '',
        slug: 'producto-imagenes',
        brand: '',
        status: 'DRAFT',
        seoTitle: '',
        seoDescription: '',
        urlSlug: '',
        ogImageUrl: '',
      },
      media: {
        images: [
          {
            id: 'img-1',
            url: 'https://example.com/img1.jpg',
            altText: 'Imagen principal',
            position: 0,
            isPrimary: true,
            status: 'uploaded' as const,
          },
          {
            id: 'img-2',
            url: 'https://example.com/img2.jpg',
            altText: 'Imagen secundaria',
            position: 1,
            isPrimary: false,
            status: 'uploaded' as const,
          },
        ],
      },
    };

    const result = mapFormStateToActionInput(formState, storeId);

    expect(result.images).toHaveLength(2);
    expect(result.images![0].url).toBe('https://example.com/img1.jpg');
    expect(result.images![0].isPrimary).toBe(true);
    expect(result.images![0].position).toBe(0);
    expect(result.images![1].url).toBe('https://example.com/img2.jpg');
    expect(result.images![1].isPrimary).toBe(false);
    expect(result.images![1].position).toBe(1);
  });
});

describe('CREATE_PRODUCT_INITIAL_VALUES', () => {
  it('should have correct default values for all form sections', () => {
    const initial = CREATE_PRODUCT_INITIAL_VALUES;

    // Basic info defaults
    expect(initial.basicInfo.name).toBe('');
    expect(initial.basicInfo.status).toBe(PRODUCT_DEFAULT_STATUS);

    // Media defaults
    expect(initial.media.images).toHaveLength(0);

    // Variants defaults
    expect(initial.variants.hasVariants).toBe(false);
    expect(initial.variants.options).toHaveLength(0);
    expect(initial.variants.variants).toHaveLength(0);

    // Configuration defaults
    expect(initial.configurations.isDigital).toBe(false);
    expect(initial.configurations.trackInventory).toBe(true);
    expect(initial.configurations.isFeatured).toBe(false);
    expect(initial.configurations.isNew).toBe(true);
    expect(initial.configurations.allowPromotions).toBe(true);
    expect(initial.configurations.digital).toBeNull();
    expect(initial.configurations.physical).not.toBeNull();
  });
});

/**
 * Products that track expiry (sales-full-audit-2026-10-28.md, A9): their
 * opening stock travels as each variant's initial lote, never as initialStock,
 * and a lote left over from the other mode (simple ↔ variants) never travels.
 */
describe('mapFormStateToActionInput — initial lotes (A9)', () => {
  const storeId = 'store-123';
  const lote = { quantity: 20, expiryDate: '2026-12-31', batchCode: ' LOT-1 ', branchId: 'norte' };
  const variantRow = (id: string, stock: number | null, initialBatch: typeof lote | null, trackInventory = true) => ({
    id,
    sku: id,
    price: 100,
    stock,
    attributeValueIds: [`val-${id}`],
    attributeCombination: id,
    trackInventory,
    physical: null,
    digital: null,
    initialBatch,
  });

  it('a simple product sends the configuration lote and no initialStock', () => {
    const result = mapFormStateToActionInput(
      {
        ...CREATE_PRODUCT_INITIAL_VALUES,
        variants: { ...CREATE_PRODUCT_INITIAL_VALUES.variants, simpleVariant: { price: 100, stock: 7, barcode: '', sku: 'YOG' } },
        configurations: { ...CREATE_PRODUCT_INITIAL_VALUES.configurations, tracksExpiry: true, initialBatch: lote },
      },
      storeId
    );

    expect(result.variants![0].initialStock).toBeUndefined();
    expect(result.variants![0].initialBatch).toEqual({
      branchId: 'norte',
      quantity: 20,
      expiryDate: new Date('2026-12-31'),
      batchCode: 'LOT-1',
    });
  });

  it('variants send their own lote with their own stock; the leftover simple lote never travels', () => {
    const result = mapFormStateToActionInput(
      {
        ...CREATE_PRODUCT_INITIAL_VALUES,
        variants: {
          ...CREATE_PRODUCT_INITIAL_VALUES.variants,
          hasVariants: true,
          variants: [
            variantRow('entera', 5, { ...lote, quantity: null as unknown as number }),
            variantRow('descremada', 0, null),
            variantRow('sin-lote', 3, null),
            variantRow('ilimitada', 4, lote, false),
          ],
        },
        // Left over from simple mode — would land on the first variant
        configurations: { ...CREATE_PRODUCT_INITIAL_VALUES.configurations, tracksExpiry: true, initialBatch: lote },
      },
      storeId
    );

    expect(result.variants!.map((v) => v.initialStock)).toEqual([undefined, undefined, undefined, undefined]);
    expect(result.variants!.map((v) => v.initialBatch?.quantity)).toEqual([5, undefined, undefined, undefined]);
    expect(result.variants![0].initialBatch?.branchId).toBe('norte');
  });

  it('without expiry, stock is initialStock as before and no lote travels', () => {
    const result = mapFormStateToActionInput(
      {
        ...CREATE_PRODUCT_INITIAL_VALUES,
        variants: { ...CREATE_PRODUCT_INITIAL_VALUES.variants, hasVariants: true, variants: [variantRow('remera', 5, lote)] },
        configurations: { ...CREATE_PRODUCT_INITIAL_VALUES.configurations, tracksExpiry: false, initialBatch: lote },
      },
      storeId
    );

    expect(result.variants![0].initialStock).toBe(5);
    expect(result.variants![0].initialBatch).toBeUndefined();
  });
});

describe('mapFormStateToActionInput — branch of the opening stock', () => {
  const storeId = 'store-123';
  const simple = { price: 100, stock: 7, barcode: '', sku: 'YOG' };
  const build = (configurations: Partial<CreateProductFormState['configurations']>) =>
    mapFormStateToActionInput(
      {
        ...CREATE_PRODUCT_INITIAL_VALUES,
        variants: { ...CREATE_PRODUCT_INITIAL_VALUES.variants, simpleVariant: simple },
        configurations: { ...CREATE_PRODUCT_INITIAL_VALUES.configurations, ...configurations },
      },
      storeId
    );

  it('sends the chosen branch next to the opening stock', () => {
    const result = build({ initialStockBranchId: 'norte' });

    expect(result.initialStockBranchId).toBe('norte');
    expect(result.variants![0].initialStock).toBe(7);
  });

  it('sends nothing when no branch was chosen: the server puts it in the main branch', () => {
    expect(build({ initialStockBranchId: null }).initialStockBranchId).toBeUndefined();
  });

  it('does not send it for a product with expiry: its lote carries its own branch', () => {
    const result = build({
      initialStockBranchId: 'norte',
      tracksExpiry: true,
      initialBatch: { quantity: 5, expiryDate: '2026-12-31', batchCode: '', branchId: 'sur' },
    });

    expect(result.initialStockBranchId).toBeUndefined();
    expect(result.variants![0].initialBatch?.branchId).toBe('sur');
  });
});
