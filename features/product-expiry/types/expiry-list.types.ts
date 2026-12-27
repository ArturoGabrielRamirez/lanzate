import type {
  ExpiryListView,
  ExpiryTrackedSort,
  TrackedProductRow,
  UntrackedProductRow,
} from '@/features/product-expiry/types/product-expiry.types';

/**
 * The state of the products/expiry list read from the URL (`parseExpiryListParams`): which list,
 * the search, the tracked-list filters and sort, and the page.
 */
export interface ExpiryListQuery {
  view: ExpiryListView;
  search: string;
  /** A lot status of EXPIRY_TRACKED_STATUSES, or '' for every status. */
  status: string;
  /** '' = every branch. */
  branchId: string;
  sort: ExpiryTrackedSort;
  page: number;
  pageSize: number;
}

/** What the tracked list needs from the URL (the view only picks the list). */
export type ExpiryTrackedQuery = Omit<ExpiryListQuery, 'view'>;

/** A branch some active lot is in, for the branch filter. */
export interface ExpiryBranchOption {
  id: string;
  name: string;
}

/**
 * Active lots (quantity > 0) of every tracked product by status, counted before any filter: the
 * banners say how many lots expired or are about to, whatever the list shows.
 */
export interface ExpirySummary {
  expiredCount: number;
  nearExpiryCount: number;
}

/** One page of the tracked list, filtered and sorted on the server. */
export interface TrackedExpiryProductsPage {
  products: TrackedProductRow[];
  /** Products that match the filters (all pages). */
  total: number;
  /** Effective page (clamped to the last one). */
  page: number;
  /** Every tracked product of the store, unfiltered (the count on the toggle). */
  trackedCount: number;
  /** Branches of all the active lots, unfiltered, so the filter options don't shrink when filtering. */
  branches: ExpiryBranchOption[];
  summary: ExpirySummary;
}

/** One page of the untracked list, paged in the query. */
export interface UntrackedExpiryProductsPage {
  products: UntrackedProductRow[];
  /** Products that match the search (all pages). */
  total: number;
  /** Effective page (clamped to the last one). */
  page: number;
}

/** `skip` / `take` of the untracked list query. */
export interface ExpiryQueryPaging {
  skip: number;
  take: number;
}

/** What `buildExpiryBanners` needs to know. */
export interface ExpiryBannersInput {
  expiredCount: number;
  nearExpiryCount: number;
  pendingReportsCount: number;
  /** Who can approve a report is asked to review; anyone else only follows them. */
  canApprove: boolean;
  subdomain: string;
}

/** Keys of `store.productExpiry` the banners use. */
export type ExpiryBannerMessageKey =
  | 'banners.expiredTitle'
  | 'banners.expiredMessage'
  | 'banners.nearExpiryTitle'
  | 'banners.nearExpiryMessage'
  | 'pendingNotice.canApprove'
  | 'pendingNotice.waiting'
  | 'pendingNotice.review'
  | 'pendingNotice.view';

/** Translates a key of the banners (`store.productExpiry`), like the `t` of `getTranslations`. */
export type ExpiryBannersTranslate = (key: ExpiryBannerMessageKey, values?: { count: number }) => string;

/** The paginator at the bottom of each list; the page and its size go to the URL. */
export interface ExpiryListFooterProps {
  total: number;
  page: number;
  pageSize: number;
}

/** The untracked list as the server fetched it (`ExpiryUntrackedFetcher`). */
export interface ExpiryUntrackedListProps {
  products: UntrackedProductRow[];
  total: number;
  page: number;
  pageSize: number;
  search: string;
  subdomain: string;
}

/** Loading state of a list body: the rows and the footer, with or without the tracked column header. */
export interface ExpiryListBodySkeletonProps {
  /** The tracked list has a column header; the untracked one doesn't. */
  withHeader?: boolean;
}

/** One labelled value of a lot on a phone (BatchItemRow). */
export interface BatchItemDetail {
  key: string;
  label: string;
  value: string;
  className?: string;
}

/** "Desfase": the product's stock and lots don't match somewhere. */
export interface StockGapBadgeProps {
  product: TrackedProductRow;
}
