'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { LAYOUT_NEW_SALE_ROUTE } from '@/features/layout/constants/routes';
import { Link } from '@/i18n/navigation';

/**
 * "Nueva venta": the primary action of the orders list, a link to the POS (the same route as the
 * sidebar's and the floating nav's new-sale item). Icon-only on a phone. The caller decides who
 * sees it (`canStartSale`).
 */
export function NewSaleButton() {
  const t = useTranslations('orders.list');

  return (
    <Button size="field" startIcon={<Plus className="size-4" />} className="shrink-0" hideTextOnMobile aria-label={t('newSale')} asChild>
      <Link href={LAYOUT_NEW_SALE_ROUTE}>
        <span className="max-md:hidden">{t('newSale')}</span>
      </Link>
    </Button>
  );
}
