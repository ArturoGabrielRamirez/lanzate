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
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { useExpiryActivation } from '@/features/product-expiry/hooks/use-expiry-activation';
import { updateProductAction } from '@/features/products/actions/update-product.action';
import type { ProductExpiryToggleProps } from '@/features/products/types/components';

export function ProductExpiryToggle({
  productId,
  subdomain,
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

  // The route was refreshed with another value (e.g. the wizard found the product already tracking)
  const [syncedInitial, setSyncedInitial] = useState(initialTracksExpiry);
  if (syncedInitial !== initialTracksExpiry) {
    setSyncedInitial(initialTracksExpiry);
    setTracksExpiry(initialTracksExpiry);
  }

  // Turning tracking on: the hook decides between activating directly and opening the lots wizard.
  // The switch only turns on once the activation went through (onActivated), never by hand.
  const activation = useExpiryActivation({
    subdomain,
    productId,
    directPermission: 'can_update_products',
    activateDirect: () => updateProductAction(productId, { basicInfo: { tracksExpiry: true } }),
    onActivated: () => setTracksExpiry(true),
  });

  function handleToggle(checked: boolean) {
    if (checked) {
      activation.start();
      return;
    }
    setTracksExpiry(false);
    startTransition(async () => {
      try {
        const result = await updateProductAction(productId, {
          basicInfo: { tracksExpiry: false },
        });
        if (result.hasError) {
          setTracksExpiry(true);
          // The server says why it refused: show that, not a generic error
          toast.error(translateMessageKey(result.message, tGlobal, t('loadError'), result.messageValues));
          return;
        }
        router.refresh();
      } catch {
        // No connection: an error thrown inside a transition action reaches the error boundary
        setTracksExpiry(true);
        toast.error(tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED));
        // The change may have been applied on the server before the response got lost
        router.refresh();
      }
    });
  }

  function handleAlertDaysBlur() {
    startTransition(async () => {
      try {
        await updateProductAction(productId, {
          basicInfo: { expiryAlertDaysOverride: alertDays },
        });
      } catch {
        // No connection: an error thrown inside a transition action reaches the error boundary
        // Back to the saved value: the field must not show one that was never stored
        setAlertDays(initialExpiryAlertDaysOverride ?? null);
        toast.error(tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED));
        router.refresh();
      }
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
            disabled={isPending || activation.isPending}
          />
        }
        hideEditButton
      />

      {activation.wizard}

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
