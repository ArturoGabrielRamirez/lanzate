'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { Text } from '@/features/global/components/typography/text/text';
import { BatchTableColumnHeader } from '@/features/product-expiry/components/batch-table-column-header';
import { BatchTableRow } from '@/features/product-expiry/components/batch-table-row';
import type { BatchTableProps } from '@/features/product-expiry/types';

/**
 * The batches as the same industrial table as the other lists: the active ones, and under a
 * button the closed ones (history).
 */
export function BatchTable({
  batches,
  storeId,
  subdomain,
  isOwnerOrAdmin,
}: BatchTableProps) {
  const t = useTranslations('store.productExpiry');
  const [showHistory, setShowHistory] = useState(false);

  const activeBatches = batches.filter((b) => b.quantity > 0);
  const closedBatches = batches.filter((b) => b.quantity === 0);

  const renderRows = (rows: typeof batches) => (
    <IndustrialTableShell>
      <BatchTableColumnHeader />
      <div className="flex flex-col divide-y divide-border">
        {rows.map((batch) => (
          <div key={batch.id}>
            <BatchTableRow batch={batch} storeId={storeId} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
          </div>
        ))}
      </div>
    </IndustrialTableShell>
  );

  return (
    <div className="flex flex-col gap-4">
      {activeBatches.length > 0 ? (
        renderRows(activeBatches)
      ) : (
        <Text tone="muted" align="center">{t('emptyState.noResults')}</Text>
      )}

      {closedBatches.length > 0 && (
        <div className="flex flex-col gap-2">
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setShowHistory((v) => !v)}
            className="self-start"
          >
            {showHistory ? (
              <>
                <ChevronUp />
                {t('table.hideHistory')}
              </>
            ) : (
              <>
                <ChevronDown />
                {t('table.showHistory', { count: closedBatches.length })}
              </>
            )}
          </Button>

          {showHistory && (
            <div className="flex flex-col gap-2 opacity-60">
              <Text size="eyebrow" flush>{t('table.closedSection')}</Text>
              {renderRows(closedBatches)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
