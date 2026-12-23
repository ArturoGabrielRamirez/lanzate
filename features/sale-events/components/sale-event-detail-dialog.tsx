'use client';

/**
 * SaleEventDetailDialog Component
 *
 * Dialog (desktop) / Drawer (mobile) that shows read-only details for a
 * sale event. Contains a "Generar flyer" button that opens GenerateFlyerDialog.
 *
 * Receives all data via props — never calls services or data functions directly.
 */


import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { ImageDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { GenerateFlyerDialog } from '@/features/sale-events/components/generate-flyer-dialog';
import { SaleEventStatusChip } from '@/features/sale-events/components/sale-event-status-chip';
import {
  DISCOUNT_TYPE_LABELS,
  SCOPE_LABELS,
} from '@/features/sale-events/constants';
import type { SaleEventDetailDialogProps } from '@/features/sale-events/types';
import { deriveSaleEventDisplayStatus } from '@/features/sale-events/utils';
import { describeSaleEventTargets, getSaleEventTargetsForDisplay } from '@/features/sale-events/utils/describe-sale-event-targets';

function formatEventDate(date: Date | string | null): string {
  if (!date) return '—';
  return format(new Date(date), "d 'de' MMM yyyy", { locale: es });
}

export function SaleEventDetailDialog({
  event,
  subdomain,
  open,
  onOpenChange,
}: SaleEventDetailDialogProps) {
  const t = useTranslations('store.saleEvents');
  const tFlyer = useTranslations('store.saleEvents.flyer');
  const [flyerOpen, setFlyerOpen] = useState(false);

  const displayStatus = deriveSaleEventDisplayStatus({
    status: event.status,
    startAt: event.startAt,
    endAt: event.endAt,
  });

  const isFlyerAllowed =
    displayStatus === 'RUNNING' ||
    displayStatus === 'SCHEDULED' ||
    displayStatus === 'PAUSED';

  const targets =
    event.scope === 'SPECIFIC_PRODUCTS' ? describeSaleEventTargets(getSaleEventTargetsForDisplay(event)) : [];

  const value =
    typeof event.value === 'object' && 'toNumber' in event.value
      ? (event.value as { toNumber: () => number }).toNumber()
      : Number(event.value);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 flex-wrap max-lg:justify-center">
              {event.name}
              <SaleEventStatusChip displayStatus={displayStatus} />
            </DialogTitle>
            <DialogDescription>{t('detailDescription')}</DialogDescription>
          </DialogHeader>
          <DialogBody>

            {/* Event details */}
            <div className="flex flex-col gap-4 py-2">
              {/* Discount */}
              <div className="flex flex-col gap-1">
                <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                  {t('table.discountType')}
                </Typography>
                <span className="text-sm font-semibold">
                  {DISCOUNT_TYPE_LABELS[event.discountType]} — {value}
                  {event.discountType === 'PERCENTAGE' ? '%' : ''}
                </span>
              </div>

              {/* Combinable (D1) */}
              <div className="flex flex-col gap-1">
                <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                  {t('detail.combinable')}
                </Typography>
                <span className="text-sm">
                  {event.combinable ? t('detail.combinableYes') : t('detail.combinableNo')}
                </span>
              </div>

              {/* Scope */}
              <div className="flex flex-col gap-1">
                <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                  {t('table.scope')}
                </Typography>
                <span className="text-sm">{SCOPE_LABELS[event.scope]}</span>
              </div>

              {/* Targets — whole products and picked variants (point 10) */}
              {targets.length > 0 && (
                <div className="flex flex-col gap-1">
                  <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                    {t('detail.targets')}
                  </Typography>
                  <ul className="flex flex-col gap-0.5 text-sm">
                    {targets.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Date range */}
              <div className="flex flex-col gap-1">
                <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                  {t('table.startAt')}
                </Typography>
                <span className="text-sm">{formatEventDate(event.startAt)}</span>
              </div>

              {event.endAt && (
                <div className="flex flex-col gap-1">
                  <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                    {t('table.endAt')}
                  </Typography>
                  <span className="text-sm">{formatEventDate(event.endAt)}</span>
                </div>
              )}

              {/* Generate flyer button */}
              {isFlyerAllowed && (
                <Button
                  type="button"
                  onClick={() => setFlyerOpen(true)}
                  className="w-full mt-2"
                  startIcon={<ImageDown className="size-4" />}
                >
                  {tFlyer('generateMenuItem')}
                </Button>
              )}
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* Flyer dialog — rendered outside the sheet to avoid nesting */}
      {isFlyerAllowed && (
        <GenerateFlyerDialog
          event={event}
          subdomain={subdomain}
          open={flyerOpen}
          onOpenChange={setFlyerOpen}
        />
      )}
    </>
  );
}
