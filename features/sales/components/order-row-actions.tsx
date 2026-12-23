'use client';

import { Eye, Printer } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { RowActions } from '@/features/global/components/row-actions/row-actions';
import type { OrderRowActionsProps } from '@/features/sales/types/orders-list.types';

/**
 * OrderRowActions - the actions of an order row through the shared RowActions: icon buttons with
 * tooltip on a computer, one "more actions" sheet on a phone. In the shared order: view detail
 * (Enter) and print receipt (I, which opens the receipt in a new tab; the list's keyboard handler
 * does the same for the selected row). Every order can be printed, so nothing is disabled here.
 */
export function OrderRowActions({ order, subdomain, isSelected }: OrderRowActionsProps) {
  const t = useTranslations('orders.cardRow');
  const locale = useLocale();
  const saleNumber = `#${String(order.saleNumber).padStart(4, '0')}`;
  const printHref = `/${locale}/stores/${subdomain}/orders/${order.id}/print`;

  return (
    <RowActions
      menuTitle={t('moreActionsAria')}
      menuDescription={`${saleNumber} · ${order.customerName ?? t('unknownCustomer')}`}
      isSelected={isSelected}
      actions={[
        {
          key: 'view',
          kind: 'view',
          label: t('viewDetails'),
          icon: <Eye />,
          href: `/stores/${subdomain}/orders/${order.id}`,
          shortcut: '↵',
        },
        {
          key: 'print',
          label: t('printReceipt'),
          icon: <Printer />,
          onSelect: () => window.open(printHref, '_blank', 'noopener,noreferrer'),
          shortcut: 'I',
        },
      ]}
    />
  );
}
