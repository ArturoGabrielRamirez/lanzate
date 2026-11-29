'use client';

import { Bell, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { NumberStepper } from '@/features/global/components/number-stepper/number-stepper';
import { handleUpdateExpiryAlertDaysAction } from '@/features/product-expiry/actions/handle-update-expiry-alert-days.action';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS, EXPIRY_ALERT_DAYS_MAX, EXPIRY_ALERT_DAYS_MIN } from '@/features/product-expiry/constants';
import type { AlertDaysEditorProps } from '@/features/product-expiry/types';

/**
 * The days before expiry a product warns ("7d"): a quiet button with the current value that turns
 * into a stepper to change it (Enter or leaving the field saves, Escape cancels). A threshold set
 * for this product is highlighted; the store default stays quiet.
 */
export function AlertDaysEditor({ productId, subdomain, currentDays }: AlertDaysEditorProps) {
  const t = useTranslations('store.productExpiry.trackedSection');
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(currentDays ?? DEFAULT_EXPIRY_THRESHOLD_DAYS));
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const displayDays = currentDays ?? DEFAULT_EXPIRY_THRESHOLD_DAYS;
  const isOverridden = currentDays !== null;

  function handleOpen() {
    setValue(String(displayDays));
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  }

  function handleSave() {
    const parsed = parseInt(value, 10);
    const days = Number.isFinite(parsed) && parsed > 0
      ? Math.min(EXPIRY_ALERT_DAYS_MAX, Math.max(EXPIRY_ALERT_DAYS_MIN, parsed))
      : null;
    startTransition(async () => {
      await handleUpdateExpiryAlertDaysAction(subdomain, productId, days);
    });
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleSave();
    if (e.key === 'Escape') setEditing(false);
  }

  if (editing) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <Bell className="size-3 text-muted-foreground shrink-0" />
        <NumberStepper
          value={value}
          onValueChange={setValue}
          min={EXPIRY_ALERT_DAYS_MIN}
          max={EXPIRY_ALERT_DAYS_MAX}
          inputRef={inputRef}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          aria-label={t('alertDaysInputLabel')}
          decrementLabel={t('alertDaysDecrease')}
          incrementLabel={t('alertDaysIncrease')}
        />
        <span className="text-xs text-muted-foreground">{t('alertDaysUnit')}</span>
      </div>
    );
  }

  return (
    <Button
      type="button"
      // A threshold set for this product is highlighted; the default one stays quiet
      variant={isOverridden ? 'secondary' : 'ghost'}
      size="xs"
      onClick={handleOpen}
      disabled={isPending}
      tooltip={t('alertDaysHint')}
      startIcon={<Bell />}
      endIcon={<Pencil className="opacity-0 group-hover/button:opacity-50 transition-opacity" />}
    >
      {displayDays}d
    </Button>
  );
}
