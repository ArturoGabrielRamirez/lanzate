/**
 * Product Types Index
 *
 * Barrel export for all product-related type definitions.
 */

export type {
  // Input types
  CreateProductInput,
  UpdateProductInput,
  GetProductsFilters,
  AttributeInput,
  VariantInput,
  ImageInput,
  DigitalProductInput,
  InventoryInput,
  CreateFullProductInput,
  UpdateFullProductInput,

  // Response types
  PaginatedProducts,

  // Extended types with relationships
  ProductWithVariants,
  ProductWithAttributes,
  ProductWithAllRelations,

  // Page props types
  ProductListPageProps,

  // Component props types
  ProductDataTableProps,
  ProductListContainerProps,
  ProductCardRowProps,
  ProductCardProps,
  ProductGridProps,

  // Product list types
  ProductListSearchParams,
  ProductListFilters,
  CreateBundleInput,
  UpdateBundleInput,
  CreateBundleDataInput,
  UpdateInventoryInput,
  CreateReviewInput,
  CreateReviewDataInput,
  ProductBulkAction,
  BulkProductOperation,

  // Prisma types re-exports
  Product,
  ProductVariant,
  ProductImage,
  DigitalProduct,
  ProductAttribute,
  ProductAttributeValue,
  ProductStatus,
  AttributeType,
} from '@/features/products/types/product.types';

// Create Product Form types
export type {
  CreateProductBasicInfo,
  CreateProductMedia,
  CreateProductOption,
  CreateProductOptionValue,
  CreateProductVariantForm,
  CreateProductSimpleVariant,
  CreateProductVariants,
  CreateProductDigitalConfig,
  CreateProductPhysicalConfig,
  CreateProductConfigurations,
  CreateProductFormState,
  CreateProductStepValidation,
  CreateProductContextType,
  CreateProductProviderProps,
  CreateProductFormProps,
  CreateProductFormDialogProps,
  CreateProductFormContentProps,
  CreateProductMethod,
  CreateProductMethodSelectionContentProps,
  CreateProductDialogPhase,
} from '@/features/products/types/create-product-form.types';

// Scan Product types
export type {
  ScanProductResult,
  ScanProductInput,
  ScanProductContentProps,
  ScanPhase,
} from '@/features/products/types/scan-product.types';

// AI Create Product types
export type {
  AiCreateProductInput,
  AiCreateProductContentProps,
  AiCreateProductPhase,
} from '@/features/products/types/ai-create-product.types';
