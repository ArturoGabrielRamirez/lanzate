'use client';

import { CalendarClock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { SwitchField } from '@/features/global/components/form';
import { NumberField } from '@/features/global/components/form/number-field';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import { updateProductAction } from '@/features/products/actions/update-product.action';
import type { ProductExpiryToggleProps } from '@/features/products/types/components';

export function ProductExpiryToggle({
  productId,
  initialTracksExpiry,
  initialExpiryAlertDaysOverride,
}: ProductExpiryToggleProps) {
  const t = useTranslations('store.productExpiry');
  const router = useRouter();

  const [tracksExpiry, setTracksExpiry] = useState(initialTracksExpiry);
  const [alertDays, setAlertDays] = useState<number | null>(
    initialExpiryAlertDaysOverride ?? null,
  );
  const [isPending, startTransition] = useTransition();

  function handleToggle(checked: boolean) {
    setTracksExpiry(checked);
    startTransition(async () => {
      const result = await updateProductAction(productId, {
        basicInfo: { tracksExpiry: checked },
      });
      if (result.hasError) {
        setTracksExpiry(!checked);
        toast.error(t('loadError'));
        return;
      }
      router.refresh();
    });
  }

  function handleAlertDaysBlur() {
    startTransition(async () => {
      await updateProductAction(productId, {
        basicInfo: { expiryAlertDaysOverride: alertDays },
      });
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium leading-none">
              {t('tracksExpiry.label')}
            </span>
            <span className="text-xs text-muted-foreground">
              {t('tracksExpiry.description')}
            </span>
          </div>
        </div>
        <SwitchField
          hideLabel
          label={t('tracksExpiry.label')}
          checked={tracksExpiry}
          onCheckedChange={handleToggle}
          disabled={isPending}
        />
      </div>

      {tracksExpiry && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-dashed">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium leading-none">
              {t('expiryAlertDaysOverride.label')}
            </span>
            <span className="text-xs text-muted-foreground">
              {t('expiryAlertDaysOverride.description', { days: DEFAULT_EXPIRY_THRESHOLD_DAYS })}
            </span>
          </div>
          {/* Save when focus leaves the entire NumberField group (input + stepper buttons) */}
          <div
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                handleAlertDaysBlur();
              }
            }}
          >
            <NumberField
              showStepper
              label={t('expiryAlertDaysOverride.label')}
              hideLabel
              value={alertDays}
              controlledOnChange={(val) => setAlertDays(val)}
              min={1}
              step={1}
              allowDecimals={false}
              disabled={isPending}
            />
          </div>
        </div>
      )}
    </div>
  );
}
