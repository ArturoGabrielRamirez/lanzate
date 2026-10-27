import type { OrderFilterOptionDefinition } from '@/features/sales/types/order-filter-options.types';

export const ORDER_LIFECYCLE_STATUS_FILTER_OPTIONS: OrderFilterOptionDefinition[] = [
  { value: '', labelKey: 'orders.filters.statusAll' },
  { value: 'OPEN', labelKey: 'orders.lifecycleStatus.OPEN' },
  { value: 'COMPLETED', labelKey: 'orders.lifecycleStatus.COMPLETED' },
  { value: 'CANCELLED', labelKey: 'orders.lifecycleStatus.CANCELLED' },
  { value: 'QUOTE', labelKey: 'orders.lifecycleStatus.QUOTE' },
];

export const ORDER_PAYMENT_STATUS_FILTER_OPTIONS: OrderFilterOptionDefinition[] = [
  { value: '', labelKey: 'orders.filters.paymentStatusAll' },
  { value: 'UNPAID', labelKey: 'orders.paymentStatus.UNPAID' },
  { value: 'PARTIALLY_PAID', labelKey: 'orders.paymentStatus.PARTIALLY_PAID' },
  { value: 'PAID', labelKey: 'orders.paymentStatus.PAID' },
  { value: 'PARTIALLY_REFUNDED', labelKey: 'orders.paymentStatus.PARTIALLY_REFUNDED' },
  { value: 'REFUNDED', labelKey: 'orders.paymentStatus.REFUNDED' },
];

export const ORDER_CHANNEL_FILTER_OPTIONS: OrderFilterOptionDefinition[] = [
  { value: '', labelKey: 'orders.filters.channelAll' },
  { value: 'POS', labelKey: 'orders.channel.POS' },
  { value: 'STOREFRONT', labelKey: 'orders.channel.STOREFRONT' },
];
