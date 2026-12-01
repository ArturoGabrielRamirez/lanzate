'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { DetailsItem } from '@/features/global/components/details-card/details-item';
import { SwitchField } from '@/features/global/components/form';
import { NumberField } from '@/features/global/components/form/number-field';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import { updateProductAction } from '@/features/products/actions/update-product.action';
import type { ProductExpiryToggleProps } from '@/features/products/types/components';

export function ProductExpiryToggle({
  productId,
  initialTracksExpiry,
  initialExpiryAlertDaysOverride,
}: ProductExpiryToggleProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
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
        // The server says why it refused (e.g. stock without lots): show that, not a generic error
        toast.error(translateMessageKey(result.message, tGlobal, t('loadError'), result.messageValues));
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

  // The same compact rows as the rest of the details card: label and hint on the left, the control on the right
  return (
    <div className="flex flex-col">
      <DetailsItem
        label={t('tracksExpiry.label')}
        description={t('tracksExpiry.description')}
        value={
          <SwitchField
            hideLabel
            label={t('tracksExpiry.label')}
            checked={tracksExpiry}
            onCheckedChange={handleToggle}
            disabled={isPending}
          />
        }
        hideEditButton
      />

      {tracksExpiry && (
        <DetailsItem
          label={t('expiryAlertDaysOverride.label')}
          description={t('expiryAlertDaysOverride.description', { days: DEFAULT_EXPIRY_THRESHOLD_DAYS })}
          value={
            // Save when focus leaves the entire NumberField group (input + stepper buttons)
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
          }
          hideEditButton
        />
      )}
    </div>
  );
}
