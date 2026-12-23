import { CheckCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import type { ExpiryUntrackedPanelProps } from '@/features/product-expiry/types';

/**
 * Frame of the "Sin seguimiento" list of the batches page. The search and the switch between
 * lists live in the toolbar (ExpiryListSwitcher); this shows the list the server fetched (with
 * its own shell and footer, ExpiryUntrackedList), or says every product is tracked when there is
 * none left.
 */
export function ExpiryUntrackedPanel({ count, children }: ExpiryUntrackedPanelProps) {
  const t = useTranslations('store.productExpiry.untrackedPanel');

  if (count === 0) {
    return (
      <div data-testid="all-tracked-message" className="flex grow flex-col">
        <EmptyState icon={<CheckCircle className="h-4 w-4" />} title={t('allTracked')} />
      </div>
    );
  }

  return <div className="flex grow flex-col">{children}</div>;
}
