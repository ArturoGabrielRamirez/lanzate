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
  ProductAttributeFilter,
  AttributeValueInput,
  AttributeInput,
  VariantInput,
  InitialBatchInput,
  ImageInput,
  DigitalProductInput,
  PhysicalProductInput,
  InventoryInput,
  CreateFullProductInput,
  UpdateFullProductInput,

  // Serialized / list types
  SerializedProductVariant,
  ProductListItem,

  // Response types
  PaginatedProducts,

  // Extended types with relationships
  ProductWithAllRelations,

  // List utility types
  ProductListSearchParams,
  ProductListFilters,
  ProductBulkAction,
  BulkProductOperation,

  // Data input types
  CreateBundleInput,
  UpdateBundleInput,
  CreateBundleDataInput,
  UpdateInventoryInput,
  CreateReviewInput,
  CreateReviewDataInput,

  // Inventory / review response types
  InventoryStatus,
  InventoryStatusResponse,
  ProductReviewWithUser,
  PaginatedReviews,

  // Digital product types

  // Service result types
  DeleteVariantResult,

  // Prisma types re-exports
  Product,
  ProductVariant,
  ProductImage,
  DigitalProduct,
  ProductAttribute,
  ProductAttributeValue,
  ProductStatus,
  AttributeType,
  ProductReview,
} from '@/features/products/types/product.types';

// Product detail domain types
export type {
  ProductDetail,
  VariantWithRelations,
  VariantAttributeGroup,
} from '@/features/products/types/product-detail.types';

// Product listing domain types
export type {
  ProductListingFilters,
  ProductWithBasicRelations,
  ParsedProductParams,
} from '@/features/products/types/product-listing.types';

// Component props
export type {
  ProductListPageProps,
  ProductListingPageProps,
  ProductDetailPageProps,
  ProductDataTableProps,
  ProductListContainerProps,
  ProductListFetcherProps,
  InventoryListFetcherProps,
  InventoryTransferRowProps,
  TransferStockContext,
  TransferStockDialogProps,
  ProductCardRowProps,
  ProductCardProps,
  ProductGridProps,
  ProductFiltersProps,
  ProductPaginationProps,
  ProductImageGalleryProps,
  VariantSelectorProps,
  VariantOptionProps,
  ProductReviewsProps,
  ReviewSummaryProps,
  ProductDetailContentProps,
  ProductVariantSectionProps,
  ProductActionsProps,
  ProductExpiryToggleProps,
  RawSearchParams,
} from '@/features/products/types/components';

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
  InitialBatchFormData,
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
  AiDataResult,
  AiCreateProductContentProps,
  AiCreateProductPhase,
  AiSdkUsage,
} from '@/features/products/types/ai-create-product.types';

// Inventory Transfer types
export type {
  InventoryTransferInput,
  InventoryTransferActionInput,
} from '@/features/products/types/inventory-transfer.types';

// Inventory types
export type {
  TransferInventoryDataInput,
  VariantWithInventory,
  BranchInfo,
  VariantBranchStock,
  VariantStockOverview,
} from '@/features/products/types/inventory.types';

// Edit Variant Form types
export type {
  EditVariantFormState,
  EditVariantDialogProps,
  VariantForEdit,
  UpdateVariantInput,
} from '@/features/products/types/edit-variant-form.types';

// Gate types
export type { AddProductButtonGateProps } from '@/features/products/types/gate';

// Barcode Lookup types
export type { BarcodeLookupResult } from '@/features/products/types/barcode-lookup.types';

// Digital file types
export type { DigitalFileSource, ResolvedDigitalFile } from '@/features/products/types/digital-file.types';
