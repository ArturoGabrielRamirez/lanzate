/**
 * Product Component Props
 *
 * All component and page prop types for the products feature.
 */

import type { ItemIconVariant } from "@/features/global/types/item.types";
import type { BreadcrumbEntry } from "@/features/global/types/page-header.types";
import type {
  BranchInfo,
  VariantWithInventory,
} from "@/features/products/types/inventory.types";
import type {
  ProductDetail,
  VariantWithRelations,
} from "@/features/products/types/product-detail.types";
import type {
  AdminProductDetail,
  AdminProductVariant,
  AdminVariantDetail,
} from "@/features/products/types/product-detail.types";
import type { FormStockAdjust } from '@/features/products/types/product-form-stock.types';
import type {
  DaySales,
  ProductSalesStats,
} from "@/features/products/types/product-sales.types";
import type { ProductTimelineItem } from "@/features/products/types/product-timeline.types";
import type {
  ProductListItem,
  ProductReviewWithUser,
} from "@/features/products/types/product.types";

import type {
  AccountType,
  AttributeType,
  Product,
  ProductImage,
  ProductVariant,
} from "@prisma/client";
import type { ReactNode } from "react";
// ---------------------------------------------------------------------------
// Admin product detail props
// ---------------------------------------------------------------------------

/**
 * Minimal serialized variant for storefront card/grid props.
 * Compatible with both stores' SerializedVariant and products' SerializedProductVariant.
 */
type StorefrontVariant = Omit<
  ProductVariant,
  "price" | "promotionalPrice" | "cost"
> & {
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
};

/**
 * Raw URL search params shape used by server components.
 */
export type RawSearchParams = Record<string, string | string[] | undefined>;

// ---------------------------------------------------------------------------
// Page props
// ---------------------------------------------------------------------------

/**
 * Props for ProductListPage component
 *
 * Page props for the store products listing route
 * Route: /app/[locale]/(private)/stores/[subdomain]/products
 */
export interface ProductListPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Props for ProductListingPage component
 *
 * Page props for product listing route
 * Route: /app/[locale]/s/[subdomain]/products/page.tsx
 */
export interface ProductListingPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<{
    search?: string;
    page?: string;
    sort?: string;
    order?: string;
  }>;
}

/**
 * Props for ProductDetailPage component
 *
 * Page props for product detail route
 * Route: /app/[locale]/s/[subdomain]/products/[slug]/page.tsx
 */
export interface ProductDetailPageProps {
  params: Promise<{ subdomain: string; slug: string; locale: string }>;
  /** `variant` pre-selects a variant on load — e.g. arriving from a variant card's link. */
  searchParams: Promise<{ variant?: string }>;
}

// ---------------------------------------------------------------------------
// Admin / data-table props
// ---------------------------------------------------------------------------

/**
 * Props for ProductDataTable component
 *
 * Client component that displays products in a data table format
 * with sorting, filtering, and pagination support.
 */
export interface ProductDataTableProps {
  /** Initial product data loaded from server */
  initialData: Product[];
  /** Total number of products for pagination */
  totalItems: number;
  /** Store ID for fetching more products */
  storeId: string;
}

/**
 * Props for ProductListContainer component
 *
 * Client component that displays products using BaseCard in row layout
 * with nuqs URL state management for search, filters, and pagination.
 */
export interface ProductListContainerProps {
  /** Initial product data loaded from server */
  products: ProductListItem[];
  /** Total number of products for pagination */
  total: number;
  /** Total number of products in the store ignoring filters (quota checks) */
  totalAll: number;
  /** Store ID for the current store */
  storeId: string;
  /** Store subdomain for navigation */
  subdomain: string;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canDuplicate?: boolean;
  canManageStock?: boolean;
}

/**
 * Props for ProductListFetcher component
 *
 * Async server component that fetches products and passes them to ProductListContainer.
 */
export interface ProductListFetcherProps {
  storeId: string;
  subdomain: string;
  searchParams: RawSearchParams;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canDuplicate?: boolean;
  canManageStock?: boolean;
}

/**
 * Props for InventoryListFetcher component
 *
 * Async server component that fetches inventory data and branches for a store,
 * then renders InventoryListContainer with the results.
 */
export interface InventoryListFetcherProps {
  storeId: string;
}

/**
 * Props for InventoryTransferRow component
 *
 * Single inventory row using BaseCard with layout="row".
 * Displays variant information with stock per branch and transfer action.
 */
export interface InventoryTransferRowProps {
  variant: VariantWithInventory;
  branches: BranchInfo[];
  storeId: string;
  totalStock: number;
  gridTemplateColumns: string;
}

/**
 * What the dialog was opened from. Whichever dimension is named here (the
 * variant, or the source branch) is fixed and rendered as a locked field —
 * everything else stays an interactive picker.
 */
export type TransferStockContext =
  | { type: "variant"; variantId: string; variantLabel: string; defaultSourceBranchId?: string }
  | { type: "product"; product: ProductListItem }
  | { type: "branch"; branchId: string; branchName: string };

export interface TransferStockDialogProps {
  storeId: string;
  context: TransferStockContext;
  /** Custom trigger button (uncontrolled mode) */
  trigger?: ReactNode;
  onTransferComplete?: () => void;
  /** Controlled open state — when provided, DialogTrigger is not rendered */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Props for ProductCardRow component
 *
 * Single product row using BaseCard with layout="row".
 * Displays product info with checkbox for bulk selection.
 */
export interface ProductCardRowProps {
  /** Product data to display */
  product: ProductListItem;
  /** Whether this product is selected for bulk actions */
  isSelected: boolean;
  /** Callback when selection checkbox is toggled */
  onToggleSelect: (productId: string) => void;
  /** Store subdomain for navigation */
  subdomain: string;
  /** Store ID for inventory transfer actions */
  storeId: string;
  canEdit?: boolean;
  canDelete?: boolean;
  canDuplicate?: boolean;
  canManageStock?: boolean;
}

// ---------------------------------------------------------------------------
// Storefront / listing props
// ---------------------------------------------------------------------------

/**
 * Props for ProductCard component
 *
 * Card displaying a product with image, name, price, and cart button.
 */
export interface ProductCardProps {
  product: Product & {
    images?: ProductImage[];
    variants?: StorefrontVariant[];
    hasActiveCampaign?: boolean;
  };
  storeSubdomain: string;
}

/**
 * Props for ProductGrid component
 *
 * Responsive grid layout for displaying product cards.
 */
export interface ProductGridProps {
  products: (Product & {
    images?: ProductImage[];
    variants?: StorefrontVariant[];
  })[];
  storeSubdomain: string;
  emptyMessage?: string;
}

/**
 * Props for ProductFilters component
 */
export interface ProductFiltersProps {
  className?: string;
  storeId?: string;
  /** Optional account type for AddProductButtonGate limit checking */
  accountType?: AccountType;
  /** Optional current product count for AddProductButtonGate limit checking */
  currentProductCount?: number;
  canCreate?: boolean;
}

/**
 * Props for ProductPagination component
 */
export interface ProductPaginationProps {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  isLoading?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: string) => void;
  isPending?: boolean;
}

// ---------------------------------------------------------------------------
// Product detail props
// ---------------------------------------------------------------------------

/**
 * Props for ProductImageGallery component
 *
 * Client component for displaying product images with zoom functionality
 */
export interface ProductImageGalleryProps {
  images: ProductImage[];
  productName: string;
  className?: string;
  /** Aspect ratio for the main image display. Defaults to "square". */
  aspectRatio?: "square" | "video";
}

/**
 * Props for VariantSelector component
 *
 * Client component for selecting product variants
 */
export interface VariantSelectorProps {
  variants: VariantWithRelations[];
  onVariantChange: (variant: VariantWithRelations) => void;
  className?: string;
}

/**
 * Props for VariantOption component
 *
 * Individual option within variant selector
 */
export interface VariantOptionProps {
  value: string;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  type?: AttributeType;
}

/**
 * Props for ProductReviews component
 *
 * Component for displaying product reviews
 */
export interface ProductReviewsProps {
  productId: string;
  initialReviews?: ProductReviewWithUser[];
  averageRating?: number;
  totalReviews?: number;
  className?: string;
}

/**
 * Props for ReviewSummary component
 *
 * Shows average rating and review count
 */
export interface ReviewSummaryProps {
  averageRating: number;
  totalReviews: number;
  className?: string;
}

/**
 * Props for ProductDetailContent component
 *
 * Main content component for product detail page
 */
export interface ProductDetailContentProps {
  product: ProductDetail;
  storeSubdomain: string;
}

/**
 * Props for admin product detail page
 * Route: /app/[locale]/(private)/stores/[subdomain]/products/[productId]
 */
export interface ProductAdminDetailPageProps {
  params: Promise<{ subdomain: string; productId: string; locale: string }>;
}

/**
 * Props for ProductAdminDetailPageFetcher — server wrapper that fetches product
 * name and breadcrumb data before rendering ProductAdminDetailContent
 */
export interface ProductAdminDetailPageFetcherProps {
  productId: string;
  subdomain: string;
  locale: string;
  /** Whether the current user is the store owner or holds `can_approve_batch_adjustments` — gates Approve/Resolve-hold buttons in the batches tab */
  isOwnerOrAdmin: boolean;
}

/**
 * Props for ProductAdminDetailContent — main layout wrapper (async server component)
 */
export interface ProductAdminDetailContentProps {
  productId: string;
  subdomain: string;
  locale: string;
  productName: string;
  additionalCrumbs: BreadcrumbEntry[];
  storeId: string;
  tracksExpiry: boolean;
  /** Whether the current user is the store owner or holds `can_approve_batch_adjustments` — gates Approve/Resolve-hold buttons in the batches tab */
  isOwnerOrAdmin: boolean;
}

/** Props for the call to action of the batches tab of a product that does not track expiry yet. */
export interface BatchTabEnableStateProps {
  productId: string;
}

/**
 * Props for ProductAdminDetailTabs — client component handling tab state
 */
export interface ProductAdminDetailTabsProps {
  variantsContent: ReactNode;
  batchesContent?: ReactNode;
  tracksExpiry?: boolean;
  productId: string;
}

/**
 * Props for ProductAdminImagesFetcher — async server component
 */
export interface ProductAdminImagesFetcherProps {
  productId: string;
  subdomain: string;
  mode?: "product" | "variant";
}

/**
 * Props for ProductAdminInfoFetcher — async server component
 */
export interface ProductAdminInfoFetcherProps {
  productId: string;
  subdomain: string;
}

/**
 * Props for ProductAdminTimelineFetcher — async server component
 */
export interface ProductAdminTimelineFetcherProps {
  productId: string;
  subdomain: string;
  mode?: "product" | "variant";
}

/**
 * Props for ProductHeroCard — image gallery + meta list card
 */
export type DotColor = "success" | "warning" | "info" | "error";

export interface MetaItemProps {
  keyLabel: string;
  value: string;
  icon: React.ReactNode;
  iconVariant?: ItemIconVariant;
  dotColor?: DotColor;
  showCheck?: boolean;
}

export interface ProductPricingCardProps {
  product: Pick<AdminProductDetail, "priceRange" | "variants" | "totalStock" | "hasTrackedStock" | "unlimitedVariantCount" | "branchCount" | "storeBranchCount" | "lowStockVariantCount" | "outOfStockVariantCount">;
  salesStats: ProductSalesStats | null;
}

export interface ProductPricingChangeBadgeProps {
  pct: number;
}

export interface ProductSalesChartProps {
  data: DaySales[];
}

export interface ProductInventoryCardProps {
  product: Pick<
    AdminProductDetail,
    | "trackInventory"
    | "totalStock"
    | "hasTrackedStock"
    | "unlimitedVariantCount"
    | "branchCount"
    | "storeBranchCount"
    | "lowStockVariantCount"
    | "outOfStockVariantCount"
  >;
}

export interface ProductVariantsSectionProps {
  variants: AdminProductVariant[];
  storeId: string;
  productId: string;
  subdomain: string;
  canDelete?: boolean;
  /** The user can edit products: only then are the prices editable from the table. */
  canEdit?: boolean;
  /** The user can manage stock: only then can units be added or taken out from the table. */
  canManageStock?: boolean;
}

export interface VariantDetailsCardProps {
  variant: AdminVariantDetail;
  subheaderSlot: ReactNode;
  subdomain: string;
  /** The user can manage stock: only then do the branch rows get the pencil that adjusts it. */
  canManageStock: boolean;
}

export interface VariantDetailInfoFetcherProps {
  variantId: string;
  productId: string;
  subdomain: string;
}

export interface VariantHeroFetcherProps {
  productId: string;
  subdomain: string;
}

export interface VariantDetailActionsCardProps {
  variant: AdminVariantDetail;
  subdomain: string;
  canDelete?: boolean;
  canEdit?: boolean;
  /** Whether the current user can manage stock (gates the transfer-stock trigger) */
  canManageStock?: boolean;
}

export interface VariantDetailActionsFetcherProps {
  variantId: string;
  subdomain: string;
}

export interface ProductHeroCardProps {
  product: Pick<AdminProductDetail, "id" | "storeId" | "images" | "name">;
  /** The user can edit products: only then is the "Edit images" button drawn. */
  canEdit?: boolean;
  /** Aspect ratio for the main image display. Defaults to "square". */
  imageAspectRatio?: "square" | "video";
}

export interface ProductDetailsCardProps {
  product: AdminProductDetail;
  activitySlot?: ReactNode;
  /**
   * Subdomain of the store. The stock pencil of a product with expiry leads to the batches tab of
   * its detail, and it is forwarded to EditProductForm (inline batch section, "Ajustar stock").
   */
  subdomain: string;
  /**
   * Owner or employee with can_manage_stock: only then are the stock pencils (the total stock of a
   * simple product, the inline batch section of the edit form) drawn.
   */
  canManageStock?: boolean;
  /** The user can edit products: only then are the edit pencils drawn. */
  canEdit: boolean;
}

/**
 * Props for ProductTimelineFull — expanded horizontal timeline with status sidebar
 */
export interface ProductTimelineMiniProps {
  allItems: ProductTimelineItem[];
}

export interface ProductTimelineFullProps {
  allItems: ProductTimelineItem[];
  productStatus: string;
  variantCount: number;
  totalStock: number;
}

/**
 * Props for ProductTimelineHeader — collapsible header with mini strip and expand toggle
 */
export interface ProductTimelineHeaderProps {
  allItems: ProductTimelineItem[];
  title: string;
}

/**
 * Props for ProductStatusTimeline — product lifecycle timeline card (client)
 */
export interface ProductStatusTimelineProps {
  allItems: ProductTimelineItem[];
  productStatus: string;
  variantCount: number;
  totalStock: number;
  title: string;
}

/**
 * Props for MediaStep — step 2 of product create/edit form
 */
export interface MediaStepProps {
  /** Entity ID for media uploads: storeId for create, productId for edit */
  entityId: string;
  /** Editing a saved product: files it points to are deleted by the form once it is saved, not when removed or replaced. */
  deferDeletion?: boolean;
}

/**
 * Navigation label strings for ProductFormContent
 */
export interface ProductFormNavigationLabels {
  back: string;
  next: string;
  submit: string;
  submitting: string;
  cancel: string;
  exitTooltip: string;
  /** Label for the destructive cancel button shown next to Next/Complete, on every step */
  destructiveCancel?: string;
}

/**
 * Props for ProductFormContent — shared stepper shell for create and edit product forms
 */
export interface ProductFormContentProps {
  /** Entity ID for media uploads: storeId for create, productId for edit */
  entityId: string;
  /** Store of the product when editing (there entityId is the product): the name check looks in it. */
  storeId?: string;
  /** Called when user hits back on step 1. If absent, back on step 1 closes the dialog. */
  onExitFlow?: () => void;
  /** Called by a second "cancel" button shown next to Back from step 2 onward. Omit to hide the button (Back already covers exiting the flow). */
  onCancelFlow?: () => void;
  /** Called by the destructive cancel button shown next to Next/Complete, on every step. Omit to hide the button. */
  onDestructiveCancel?: () => void;
  /** Called when the form is submitted (all steps valid). Caller owns the action call. */
  onComplete: () => Promise<void>;
  isSubmitting: boolean;
  navigationLabels: ProductFormNavigationLabels;
  /** Header rendered above the stepper (e.g. CreateProductDialogHeader or EditProductDialogHeader) */
  headerComponent: ReactNode;
  /** True when editing an existing product — reveals settings that only make sense post-creation (e.g. "Permitir promociones"). */
  isEditing?: boolean;
  /** Sum of active ProductBatch quantities for this product — forwarded to OptionsVariantsStep to disable the tracksExpiry switch and power the stock-vs-batches warning. Always 0/undefined in create mode. */
  activeBatchQuantitySum?: number;
  /** Edit mode: owner or employee with can_manage_stock — shows "Ajustar stock" for existing stock. */
  canManageStock?: boolean;
  /** Shows only this step (a value of PRODUCT_FORM_STEPS) with Cancel and Save, instead of the stepper. Edit mode only. */
  sectionStep?: number;
  /** Opens the "Nueva variante" panel when the variants step shows (edit only). */
  openAddVariant?: boolean;
  /** Edit mode only: lets the stock of the variants that already have some be adjusted from the form. */
  stockAdjust?: FormStockAdjust;
}

/**
 * Props for ProductAdminImageGrid — mobile image grid with hero + thumbnails (client)
 */
export interface ProductAdminImageGridProps {
  images: ProductImage[];
  productName: string;
}

/**
 * Props for PricingRow — local helper inside VariantAdminDetailContent
 */
export interface PricingRowProps {
  label: string;
  value: string;
  muted?: boolean;
}

/**
 * Props for ProductAdminVariantsFetcher — async server component
 */
export interface ProductAdminVariantsFetcherProps {
  productId: string;
  subdomain: string;
  excludeVariantId?: string;
}

/**
 * Props for ProductAdminVariantsList — variants list container
 */
export interface ProductAdminVariantsListProps {
  variants: AdminProductVariant[];
  storeId: string;
  productId: string;
  subdomain: string;
  excludeVariantId?: string;
  canDelete?: boolean;
  /** The user can edit products: only then are the prices editable from the table. */
  canEdit?: boolean;
  /** The user can manage stock: only then can units be added or taken out from the table. */
  canManageStock?: boolean;
}

/**
 * Props for VariantCardRow — single variant row (BaseCard row layout)
 */
export interface VariantCardRowProps {
  variant: AdminProductVariant;
  storeId: string;
  productId: string;
  subdomain: string;
  isLastVariant: boolean;
  canDelete?: boolean;
  /** The user can edit products: only then is the price editable from the row. */
  canEdit?: boolean;
  /** The user can manage stock: only then can units be added or taken out from the row. */
  canManageStock?: boolean;
}

/**
 * Props for ProductVariantAdminDetailPage
 * Route: /app/[locale]/(private)/stores/[subdomain]/products/[productId]/variants/[variantId]
 */
export interface ProductVariantAdminDetailPageProps {
  params: Promise<{
    subdomain: string;
    productId: string;
    variantId: string;
    locale: string;
  }>;
}

/**
 * Props for VariantAdminDetailLayout — main layout for the variant detail page
 */
export interface VariantAdminDetailLayoutProps {
  variantId: string;
  productId: string;
  subdomain: string;
  /** Whether the current user is the store owner or holds `can_approve_batch_adjustments` — gates Approve/Resolve-hold buttons in the batches section */
  isOwnerOrAdmin: boolean;
}

/**
 * Props for ProductVariantSection component
 *
 * Client component that manages variant selection state and price display.
 */
export interface ProductVariantSectionProps {
  variants: VariantWithRelations[];
}

/**
 * Props for ProductActions component
 *
 * Component for product actions (add to cart, buy now, etc.)
 */
export interface ProductActionsProps {
  selectedVariant: ProductVariant;
  productId: string;
  isDigital: boolean;
  inStock: boolean;
  className?: string;
}

export interface ProductExpiryToggleProps {
  productId: string;
  initialTracksExpiry: boolean;
  initialExpiryAlertDaysOverride: number | null;
}

