/**
 * Sale Event Feature Types
 *
 * All types for the sale event management feature.
 * Derived from Prisma types — no manually duplicated interfaces.
 */

import type { PrismaTransactionClient, ServerResponse } from '@/features/global/types';

import type { Prisma, SaleEvent, SaleEventDiscountType, SaleEventProduct, SaleEventScope, SaleEventStatus } from '@prisma/client';
import type { ReactNode } from 'react';


export type SelectOption = { id: string; name: string; price?: number };

export interface GetSaleEventsResult {
  events: SaleEventWithProducts[];
  expiredEventIds: Set<string>;
  /** Events matching the filters across every page. */
  total: number;
}

export interface FlyerRateLimitEntry {
  count: number;
  resetAt: number;
}

export interface FlyerStoreTheme {
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  borderRadius: string;
  fontFamily: string;
}

export interface FlyerStoreInfo {
  name: string;
  subdomain: string;
  logoUrl: string | null;
  storeTheme: FlyerStoreTheme | null;
}

export interface BundleSelectItem {
  id: string;
  name: string;
  price: number;
  individualTotal?: number;
}

export interface EffectivePriceResult {
  effectivePrice: number;
  /** Names joined with " + " when combinable campaigns were chained (D1). */
  eventName: string;
  saleEventIds: string[];
}

export type RunningEventForPricing = Prisma.SaleEventGetPayload<{
  include: {
    saleEventProducts: { select: { productId: true } };
    saleEventVariants: { select: { variantId: true } };
  };
}>;

/** Input for computeEffectivePrice — the single campaign price rule. */
export interface EffectivePriceInput {
  /** Catalog price (ProductVariant.price). */
  listPrice: number;
  productId: string;
  /** Variant being priced — campaigns can target picked variants (point 10). */
  variantId: string;
  allowPromotions: boolean;
  /** Candidate campaigns; the rule itself re-checks status and dates against `at`. */
  events: RunningEventForPricing[];
  /** Moment to evaluate campaigns at. Defaults to now. */
  at?: Date;
  /**
   * Campaigns honored even if no longer ACTIVE (M8): the ones the till applied
   * to an offline sale. Their dates are still checked against `at`.
   */
  honoredEventIds?: string[];
}

/** A campaign that priced a variant, in the order it was applied. */
export interface AppliedSaleEvent {
  id: string;
  name: string;
}

/**
 * Output of computeEffectivePrice. effectivePrice === listPrice when no campaign
 * applies (then eventName is null and both lists are empty). Two or more
 * applied events mean combinable campaigns were chained (D1).
 */
export interface EffectivePriceResolution {
  listPrice: number;
  effectivePrice: number;
  /** Names joined with " + ", for display. */
  eventName: string | null;
  saleEventIds: string[];
  appliedEvents: AppliedSaleEvent[];
}

/** Options for resolveEffectivePricesBatch / getRunningEventsForStoreData. */
export interface ResolveEffectivePricesOptions {
  /** Moment to evaluate campaigns at. Defaults to now. */
  at?: Date;
  /** Run the reads inside an existing transaction. */
  tx?: PrismaTransactionClient;
  /**
   * Offline replay (M7 + M8), `at` being the moment of the sale: a campaign
   * counts if it already existed then and its dates covered it, and either it
   * is still running at `now` or the till applied it to that line
   * (BatchPriceResolutionItem.honoredEventIds).
   */
  offline?: { now: Date; honoredEventIds: string[] };
}

/**
 * Public-safe shape of a running sale event for the storefront promotions
 * section. Decimal/Date fields are serialized to primitives.
 */
export interface StorefrontPromotion {
  id: string;
  name: string;
  discountType: SaleEventDiscountType;
  scope: SaleEventScope;
  value: number;
  /** Chains with other combinable promotions (D1) — told to the buyer on the card. */
  combinable: boolean;
  endAt: string | null;
}

/**
 * One variant/product pair to resolve a price for — input shape shared by
 * resolveEffectivePricesBatch and the storefront cart price sync action.
 */
export interface BatchPriceResolutionItem {
  variantId: string;
  productId: string;
  /** Result key when two items of one variant may price differently (offline lines). Defaults to variantId. */
  key?: string;
  /** Campaigns the till applied to this line of an offline sale (options.offline). */
  honoredEventIds?: string[];
}

/** Result of resolving one variant's effective price against running SaleEvents. */
export type BatchPriceResolutionResult = EffectivePriceResolution;

/** Input for resolveStorefrontCartPricesAction. */
export interface ResolveStorefrontCartPricesInput {
  storeId: string;
  items: BatchPriceResolutionItem[];
}

export type { SaleEvent, SaleEventProduct };
export { SaleEventDiscountType, SaleEventScope, SaleEventStatus } from '@prisma/client';

/** A variant of a campaign target, serialized for client components (point 10). */
export interface SaleEventVariantOption {
  id: string;
  price: number;
  /** "Rojo / M", or the SKU when the variant has no attributes. */
  label: string;
}

/**
 * SaleEvent with full relations for admin UI (SALE_EVENT_ADMIN_INCLUDE):
 * whole products and picked variants, each product with its active variants.
 * Prices are serialized to `number` (not Decimal) for client components.
 */
type _RawSaleEventWithProducts = Prisma.SaleEventGetPayload<{
  include: typeof import('@/features/sale-events/data/sale-event-admin-include').SALE_EVENT_ADMIN_INCLUDE;
}>;
type _RawTargetProduct = _RawSaleEventWithProducts['saleEventProducts'][number];
type _RawTargetVariant = _RawSaleEventWithProducts['saleEventVariants'][number];

export type SaleEventWithProducts = Omit<_RawSaleEventWithProducts, 'saleEventProducts' | 'saleEventVariants'> & {
  saleEventProducts: Array<
    Omit<_RawTargetProduct, 'product'> & {
      product: Omit<_RawTargetProduct['product'], 'variants'> & { variants: SaleEventVariantOption[] };
    }
  >;
  saleEventVariants: Array<
    Omit<_RawTargetVariant, 'variant'> & {
      variant: SaleEventVariantOption & {
        productId: string;
        product: { id: string; name: string; variants: SaleEventVariantOption[] };
      };
    }
  >;
};

/**
 * Computed display status derived from startAt, endAt, and stored status.
 * Never stored in the database — computed at read time.
 */
export type SaleEventDisplayStatus =
  | 'SCHEDULED'
  | 'RUNNING'
  | 'EXPIRED'
  | 'PAUSED'
  | 'ARCHIVED';

// ─── Component Prop Types ────────────────────────────────────────────────────

/** What a campaign row can do, derived from its display status (useSaleEventRowActions). */
export interface SaleEventRowActionsState {
  displayStatus: SaleEventDisplayStatus;
  canEdit: boolean;
  canGenerateFlyer: boolean;
  canPause: boolean;
  canResume: boolean;
  canArchive: boolean;
  isPending: boolean;
  pause: () => void;
  resume: () => void;
  archive: () => void;
}

/** Shared signature of the pause / resume / archive server actions used by a campaign row. */
export type StatusAction = (
  id: string,
  subdomain: string
) => Promise<ServerResponse<unknown>>;

export interface SaleEventStatusChipProps {
  displayStatus: SaleEventDisplayStatus;
}

export interface SaleEventFiltersProps {
  /** The page's main button (new campaign): the last element of the toolbar. */
  primaryAction?: ReactNode;
}

/** One of SALE_EVENT_SORTS. */
export type SaleEventSort = 'createdAt-desc' | 'startAt-asc' | 'endAt-asc' | 'name-asc';

export interface CreateSaleEventDialogProps {
  storeId: string;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface EditSaleEventDialogProps {
  event: SaleEventWithProducts;
  storeId: string;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface GenerateFlyerDialogProps {
  event: SaleEventWithProducts;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface SaleEventDetailDialogProps {
  event: SaleEventWithProducts;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** One picked product in the campaign form (point 10). */
export interface SaleEventProductSelection {
  productId: string;
  /** 'all' = whole product (new variants included); 'some' = only selectedVariantIds. */
  mode: 'all' | 'some';
  selectedVariantIds: string[];
  /** Every active variant of the product, to detect "all ticked" and drop stale ids. */
  allVariantIds: string[];
}

/** What a campaign form selection saves as. */
export interface BuiltSaleEventTargets {
  productIds: string[];
  variantIds: string[];
  /** Products in "pick variants" mode with none ticked — the form blocks saving. */
  productsWithoutVariants: string[];
}

/** Targets of a campaign, flattened for describeSaleEventTargets. */
export interface SaleEventTargetsForDisplay {
  products: { id: string; name: string }[];
  variants: { productId: string; productName: string; label: string }[];
}

/** Input of validateSaleEventTargetsService. */
export interface SaleEventTargetsInput {
  scope: SaleEventScope;
  productIds?: string[] | null;
  variantIds?: string[] | null;
}

/** A picked product in the campaign form, with how its variants are targeted (point 10). */
export interface SelectedProductDetail {
  id: string;
  name: string;
  /** Lowest variant price, shown next to the name. */
  price?: number;
  /** Every active variant of the product. */
  variants: SaleEventVariantOption[];
  /** 'all' = whole product (new variants included); 'some' = only selectedVariantIds. */
  mode: 'all' | 'some';
  selectedVariantIds: string[];
}

export interface SaleEventProductTargetRowProps {
  product: SelectedProductDetail;
  onRemove: () => void;
  onChange: (next: SelectedProductDetail) => void;
}

export interface SaleEventFormProps {
  storeId: string;
  defaultValues?: Partial<import('@/features/sale-events/schemas').CreateSaleEventInput>;
  onSubmit: (data: import('@/features/sale-events/schemas').CreateSaleEventInput) => void;
  isPending?: boolean;
  /** localStorage key for draft persistence; only pass for create (not edit) */
  draftKey?: string;
  /** Pre-populated product details for edit mode (name + optional price alongside productIds) */
  initialSelectedProducts?: SelectedProductDetail[];
}

/** One campaign row of the admin list. */
export interface SaleEventCardRowProps {
  event: SaleEventWithProducts;
  storeId: string;
  subdomain: string;
  /** At least one targeted product or variant has an expired batch in stock. */
  hasExpiredProducts: boolean;
  /** Row picked with the arrow keys: shows the E and ↵ shortcut badges. */
  isSelected?: boolean;
}

/** Campaigns list URL, already validated (see parseSaleEventListParams). */
export interface ParsedSaleEventListParams {
  search?: string;
  status?: SaleEventStatus;
  sort?: SaleEventSort;
  page: number;
  pageSize: number;
}

export interface SaleEventListFetcherProps {
  storeId: string;
  subdomain: string;
  searchParams?: Record<string, string | string[] | undefined>;
}

export interface SaleEventListContainerProps {
  /** Events of the current page. */
  events: SaleEventWithProducts[];
  /** Events matching the filters across every page. */
  total: number;
  /** Effective page (the asked one, or the last when it was past the end). */
  page: number;
  pageSize: number;
  storeId: string;
  subdomain: string;
  hasFilters?: boolean;
  /** Set of event IDs that have at least one expired product batch. */
  expiredEventIds: Set<string>;
}

export interface SaleEventsPageContentProps {
  storeId: string;
  subdomain: string;
}

export interface SaleEventListSkeletonProps {
  count?: number;
}

export interface PromotionsPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
