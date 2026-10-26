/**
 * Sale Event Feature Types
 *
 * All types for the sale event management feature.
 * Derived from Prisma types — no manually duplicated interfaces.
 */

import type { PrismaTransactionClient } from '@/features/global/types';

import type { Prisma, SaleEvent, SaleEventDiscountType, SaleEventProduct, SaleEventScope } from '@prisma/client';
import type { ReactNode } from 'react';


export type SelectOption = { id: string; name: string; price?: number };

export interface GetSaleEventsResult {
  events: SaleEventWithProducts[];
  expiredEventIds: Set<string>;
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
  eventName: string;
  saleEventId: string;
}

export type RunningEventForPricing = Prisma.SaleEventGetPayload<{
  include: {
    saleEventProducts: { select: { productId: true } };
  };
}>;

/** Input for computeEffectivePrice — the single campaign price rule. */
export interface EffectivePriceInput {
  /** Catalog price (ProductVariant.price). */
  listPrice: number;
  productId: string;
  allowPromotions: boolean;
  /** Candidate campaigns; the rule itself re-checks status and dates against `at`. */
  events: RunningEventForPricing[];
  /** Moment to evaluate campaigns at. Defaults to now. */
  at?: Date;
}

/** Output of computeEffectivePrice. effectivePrice === listPrice when no campaign applies. */
export interface EffectivePriceResolution {
  listPrice: number;
  effectivePrice: number;
  eventName: string | null;
  saleEventId: string | null;
}

/** Options for resolveEffectivePricesBatch / getRunningEventsForStoreData. */
export interface ResolveEffectivePricesOptions {
  /** Moment to evaluate campaigns at. Defaults to now. */
  at?: Date;
  /** Run the reads inside an existing transaction. */
  tx?: PrismaTransactionClient;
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
  endAt: string | null;
}

/**
 * One variant/product pair to resolve a price for — input shape shared by
 * resolveEffectivePricesBatch and the storefront cart price sync action.
 */
export interface BatchPriceResolutionItem {
  variantId: string;
  productId: string;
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

/**
 * SaleEvent with full relations for admin UI.
 * variant.price is serialized to `number` (not Decimal) for client component compatibility.
 */
type _RawSaleEventWithProducts = Prisma.SaleEventGetPayload<{
  include: {
    saleEventProducts: {
      include: {
        product: {
          include: { variants: { select: { price: true } } };
        };
      };
    };
    bundle: true;
  };
}>;

export type SaleEventWithProducts = Omit<_RawSaleEventWithProducts, 'saleEventProducts'> & {
  saleEventProducts: Array<
    Omit<_RawSaleEventWithProducts['saleEventProducts'][number], 'product'> & {
      product: Omit<
        _RawSaleEventWithProducts['saleEventProducts'][number]['product'],
        'variants'
      > & {
        variants: { price: number }[];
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

export interface SaleEventRowActionsProps {
  event: SaleEventWithProducts;
  storeId: string;
  subdomain: string;
}

export interface SaleEventStatusChipProps {
  displayStatus: SaleEventDisplayStatus;
}

export interface SaleEventFiltersProps {
  className?: string;
}

export interface SaleEventStatusSelectProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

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

export interface SaleEventDetailSheetProps {
  event: SaleEventWithProducts;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface SelectedProductDetail {
  id: string;
  name: string;
  price?: number;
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

export interface SaleEventsTableProps {
  events: SaleEventWithProducts[];
  storeId: string;
  subdomain: string;
  /** Set of event IDs that have at least one expired product batch. */
  expiredEventIds: Set<string>;
}

export interface SaleEventListFetcherProps {
  storeId: string;
  subdomain: string;
  searchParams?: Record<string, string | string[] | undefined>;
}

export interface SaleEventListContainerProps {
  events: SaleEventWithProducts[];
  storeId: string;
  subdomain: string;
  hasFilters?: boolean;
  /** Set of event IDs that have at least one expired product batch. */
  expiredEventIds: Set<string>;
}

export interface SaleEventsPageContentProps {
  storeId: string;
  subdomain: string;
  /** RSC subtree (Suspense + SaleEventListFetcher) passed from the RSC page */
  children: ReactNode;
}

export interface SaleEventListSkeletonProps {
  count?: number;
}

export interface PromotionsPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
