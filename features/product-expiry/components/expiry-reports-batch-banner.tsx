import { useTranslations } from 'next-intl';

import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import type { ExpiryReportsBatchBannerProps } from '@/features/product-expiry/types/expiry-reports-ui.types';

/**
 * The one notice of the reports page: the list is scoped to a single batch ("Ver historial de este
 * lote"); the link to clear it is in the toolbar. Nothing without a `batchId`.
 */
export function ExpiryReportsBatchBanner({ batchId }: ExpiryReportsBatchBannerProps) {
  const t = useTranslations('store.productExpiry.reportsPage');

  if (!batchId) return null;

  return <ListBanner variant="info" message={t('batchFilterNotice')} />;
}
