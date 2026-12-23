import type { SaleEventRowActionsState, SaleEventWithProducts } from '@/features/sale-events/types/sale-event.types';

export interface SaleEventsFooterProps {
  total: number;
  /** Effective page the server read. */
  page: number;
  /** Effective page size the server read (one of the footer's options). */
  pageSize: number;
}

export interface SaleEventRowActionsProps {
  event: SaleEventWithProducts;
  actions: SaleEventRowActionsState;
  /** "start → end" of the campaign, the second line of the phone sheet. */
  dates: string;
  isSelected?: boolean;
  onView: () => void;
  onEdit: () => void;
  onGenerateFlyer: () => void;
}

/** The page of campaigns a URL asks for, already read (and clamped) on the server. */
export interface LoadedSaleEventsPage {
  events: SaleEventWithProducts[];
  expiredEventIds: Set<string>;
  total: number;
  /** Effective page: the asked one, or the last when it was past the end. */
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
}
