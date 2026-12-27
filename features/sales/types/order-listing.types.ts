export interface GetOrdersFilters {
  storeId: string;
  page?: number;
  pageSize?: number;
  search?: string;
  lifecycleStatus?: string;
  channel?: string;
  paymentStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface OrderListItem {
  id: string;
  saleNumber: number;
  channel: string;
  lifecycleStatus: string;
  paymentStatus: string;
  customerName: string | null;
  total: number;
  currency: string;
  placedAt: string | null;
  createdAt: string;
  itemCount: number;
  unitCount?: number;
  paidTotal?: number;
  customerPhone?: string | null;
  customerEmail?: string | null;
  fulfillmentStatus: string | null;
  branchName: string | null;
  /** Charged offline and uploaded later with warnings (price difference, missing payment…). */
  hasOfflineWarnings: boolean;
}

export interface PaginatedOrders {
  data: OrderListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OrderListFetcherProps {
  storeId: string;
  subdomain: string;
  searchParams: Record<string, string | string[] | undefined>;
}
