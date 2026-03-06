import type { FilterOption } from '@/features/global/types/filter-buttons';

/** Filter options for the billing payment status filter UI. */
export const BILLING_PAYMENT_STATUS_FILTER_OPTIONS: FilterOption[] = [
  { label: 'Todos', value: '' },
  { label: 'Aprobados', value: 'APPROVED' },
  { label: 'Pendientes', value: 'PENDING' },
  { label: 'Reembolsados', value: 'REFUNDED' },
];
