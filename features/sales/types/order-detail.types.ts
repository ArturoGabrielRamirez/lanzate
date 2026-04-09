/**
 * Order Detail Component Types
 *
 * Props interfaces for all order detail page components.
 */

import type { SerializedOrderDetail } from '@/features/sales/utils/serialize-order-detail';

export type Order = SerializedOrderDetail;

export interface OrderDetailCardSkeletonProps {
  className?: string;
}

export interface OrderDetailPageProps {
  params: Promise<{ subdomain: string; orderId: string; locale: string }>
}

export interface OrderDetailContentProps {
  orderId: string;
  storeId: string;
  subdomain: string;
}

export interface OrderDetailSummaryFetcherProps {
  orderId: string;
  storeId: string;
  subdomain: string;
}

export interface OrderDetailSummaryProps {
  order: Order;
  subdomain: string;
}

export interface OrderDetailCustomerFetcherProps {
  orderId: string;
  storeId: string;
  subdomain: string;
}

export interface OrderDetailCustomerProps {
  order: Order;
}

export interface OrderDetailItemsFetcherProps {
  orderId: string;
  storeId: string;
  subdomain: string;
}

export interface OrderDetailItemsListProps {
  items: Order['items'];
  currency: string;
  subdomain: string;
}

export interface OrderItemCardRowProps {
  item: Order['items'][number];
  currency: string;
  subdomain: string;
}

export interface OrderDetailPaymentsFetcherProps {
  orderId: string;
  storeId: string;
}

export type Payment = Order['payments'][number];

export interface PaymentCardRowProps {
  payment: Payment;
  currency: string;
  isMobile: boolean;
}

export interface OrderDetailPaymentsListProps {
  payments: Order['payments'];
  currency: string;
}

export interface OrderDetailFulfillmentFetcherProps {
  orderId: string;
  storeId: string;
  subdomain: string;
}

export type Fulfillment = Order['fulfillments'][number];

export interface FulfillmentCardProps {
  fulfillment: Fulfillment;
  subdomain: string;
}

export interface OrderDetailFulfillmentProps {
  fulfillments: Order['fulfillments'];
  subdomain: string;
}
