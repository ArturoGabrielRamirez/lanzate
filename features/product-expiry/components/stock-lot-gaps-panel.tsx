'use client';

/**
 * StockLotGapsPanel (bloque 2)
 *
 * Inside a tracked product's row in Vencimientos: every variant × branch where
 * stock and lots don't match, with the two fixes — "Cargar como lote" (only
 * when there is stock without a lot) and "Igualar a los lotes". Without
 * permission to manage stock the gaps are shown, the buttons are not.
 */

import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { DeclareUntrackedStockDialog } from '@/features/product-expiry/components/declare-untracked-stock-dialog';
import { ReconcileStockDialog } from '@/features/product-expiry/components/reconcile-stock-dialog';
import type { StockLotGapRow, StockLotGapsPanelProps } from '@/features/product-expiry/types';
import { describeGapTarget } from '@/features/product-expiry/utils/describe-gap-target';

export function StockLotGapsPanel({ gaps, subdomain, canManageStock }: StockLotGapsPanelProps) {
  const t = useTranslations('store.productExpiry.stockGaps');
  const [declaring, setDeclaring] = useState<StockLotGapRow | null>(null);
  const [reconciling, setReconciling] = useState<StockLotGapRow | null>(null);

  if (gaps.length === 0) return null;

  return (
    <div className="mb-3 flex flex-col gap-2 border border-amber-500/40 bg-amber-500/5 p-3">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <Text size="xs" tone="inherit" weight="semibold">{t('title')}</Text>
          <Text size="caption">{t('description')}</Text>
        </div>
      </div>

      <ul className="flex flex-col divide-y divide-border/50">
        {gaps.map((gap) => {
          const untracked = gap.stock - gap.lots;
          return (
            <li key={`${gap.variantId}:${gap.branchId}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">{describeGapTarget(gap)}</span>
                <span className="text-xs tabular-nums text-amber-700 dark:text-amber-400">
                  {t(untracked > 0 ? 'rowUntracked' : 'rowMissing', { stock: gap.stock, lots: gap.lots, count: Math.abs(untracked) })}
                </span>
              </div>
              {canManageStock && (
                <div className="flex shrink-0 gap-1.5">
                  {untracked > 0 && (
                    <Button type="button" variant="outline" size="xs" onClick={() => setDeclaring(gap)}>
                      {t('declare')}
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="xs" onClick={() => setReconciling(gap)}>
                    {t('reconcile')}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {declaring && (
        <DeclareUntrackedStockDialog
          gap={declaring}
          subdomain={subdomain}
          open={!!declaring}
          onOpenChange={(open) => !open && setDeclaring(null)}
        />
      )}
      {reconciling && (
        <ReconcileStockDialog
          gap={reconciling}
          subdomain={subdomain}
          open={!!reconciling}
          onOpenChange={(open) => !open && setReconciling(null)}
        />
      )}
    </div>
  );
}
