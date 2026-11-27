'use client';

import { format } from 'date-fns';
import { WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { OfflineSaleAlertProps } from '@/features/sales/types/order-detail.types';
import { describeOfflineWarnings } from '@/features/sales/utils/describe-offline-warnings';
import { cn } from '@/features/shadcn/utils/cn';

const MONEY_KEYS = new Set(['expected', 'charged', 'missing', 'excess', 'minimum']);

/** Date and time — the hour matters here (charged 23:58, synced 09:02). */
const formatMoment = (iso: string) => format(new Date(iso), 'dd/MM/yyyy HH:mm');

/**
 * Offline Sale Alert
 *
 * Shown on the order detail when the sale was charged at the counter without
 * connection and uploaded later by the POS queue: when it happened, when it was
 * synced, and — in plain language — what the server recorded instead of
 * rejecting it (price differences, missing payment, etc.).
 */
export function OfflineSaleAlert({ info, currency }: OfflineSaleAlertProps) {
  const t = useTranslations('store.sales.offline');
  const hasWarnings = info.warnings.length > 0;

  const formatValue = (key: string, value: string | number) => {
    if (MONEY_KEYS.has(key) && typeof value === 'number') return formatCurrency(value, 'es-AR', currency);
    if (key === 'queuedAt' && typeof value === 'string') return formatMoment(value);
    return value;
  };

  return (
    <div
      className={cn(
        'rounded-lg border p-4 flex items-start gap-3',
        hasWarnings ? 'border-amber-500/40 bg-amber-500/5' : 'border-border bg-muted/30',
      )}
    >
      <WifiOff className={cn('size-5 mt-0.5 shrink-0', hasWarnings ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')} />
      <div className="flex flex-col gap-1 min-w-0">
        <Text size="xs" tone="inherit" weight="semibold">{t('alertTitle')}</Text>
        <Text size="xs">
          {info.queuedAt
            ? t('alertWhen', {
                queuedAt: formatMoment(info.queuedAt),
                syncedAt: formatMoment(info.syncedAt),
              })
            : t('alertSynced', { syncedAt: formatMoment(info.syncedAt) })}
        </Text>
        {hasWarnings && (
          <ul className="list-disc pl-4 text-sm text-amber-700 dark:text-amber-400 flex flex-col gap-0.5">
            {describeOfflineWarnings(info.warnings).map((message, index) => (
              <li key={index}>
                {t(`warnings.${message.key}`, Object.fromEntries(
                  Object.entries(message.values).map(([key, value]) => [key, formatValue(key, value)]),
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
