/**
 * Product Expiry Feature Types
 *
 * All types for the product expiry batch management feature.
 * Derived from Prisma types — no manually duplicated interfaces.
 */

import type { ReactNode } from 'react';

import type { Prisma, ProductBatch, BatchAdjustment } from '@prisma/client';

// ─── Prisma Type Re-exports ───────────────────────────────────────────────────

export type { ProductBatch, BatchAdjustment };
export { BatchAdjustmentType, BatchAdjustmentStatus, BatchHoldStatus } from '@prisma/client';

// ─── Expiry Status ────────────────────────────────────────────────────────────

/**
 * Computed expiry status — never stored in the database.
 * Derived at read time from expiryDate vs. today + effectiveThresholdDays.
 */
export type ExpiryStatus = 'EXPIRED' | 'NEAR_EXPIRY' | 'OK';

// ─── Enriched Batch Types ─────────────────────────────────────────────────────

/** ProductBatch with its computed expiry status appended */
export type ProductBatchWithStatus = ProductBatch & {
  expiryStatus: ExpiryStatus;
};

/** ProductBatch with all relations for admin UI */
export type ProductBatchWithRelations = Prisma.ProductBatchGetPayload<{
  include: {
    product: {
      include: {
        variants: { select: { id: true; price: true; cost: true } };
      };
    };
    variant: true;
    branch: true;
    adjustments: true;
  };
}>;

/** Combined type used in table rows: relations + computed status */
export type ProductBatchRow = ProductBatchWithRelations & {
  expiryStatus: ExpiryStatus;
};

// ─── Component Prop Types ─────────────────────────────────────────────────────

export interface BatchRowActionsProps {
  batch: ProductBatchRow;
  storeId: string;
  subdomain: string;
  /** Whether the current user is an owner or admin (controls "Registrar baja" visibility) */
  isOwnerOrAdmin: boolean;
}

export interface CreateBatchDialogProps {
  storeId: string;
  subdomain: string;
  productId: string;
  variantId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface ReportBatchDialogProps {
  batch: ProductBatchRow;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingAdjustment?: BatchAdjustment | null;
}

export interface BatchTableProps {
  batches: ProductBatchRow[];
  storeId: string;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

export interface BatchFiltersProps {
  className?: string;
}

export interface BatchTabContentProps {
  productId: string;
  variantId?: string;
  storeId: string;
  subdomain: string;
  children?: ReactNode;
}

export interface BatchListFetcherProps {
  storeId: string;
  subdomain: string;
  searchParams?: Record<string, string | string[] | undefined>;
}

export interface BatchListSkeletonProps {
  count?: number;
}

export interface ExpiryWarningChipProps {
  expiryStatus: ExpiryStatus;
}

// ─── Page Prop Types ──────────────────────────────────────────────────────────

export interface ExpiryPageProps {
  params: Promise<{ subdomain: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
