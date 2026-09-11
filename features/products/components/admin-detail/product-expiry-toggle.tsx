'use client';

import { CalendarClock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { updateProductAction } from '@/features/products/actions/update-product.action';
import { Input } from '@/features/shadcn/components/ui/input';
import { Switch } from '@/features/shadcn/components/ui/switch';

interface ProductExpiryToggleProps {
  productId: string;
  initialTracksExpiry: boolean;
  initialExpiryAlertDaysOverride: number | null;
}

export function ProductExpiryToggle({
  productId,
  initialTracksExpiry,
  initialExpiryAlertDaysOverride,
}: ProductExpiryToggleProps) {
  const t = useTranslations('store.productExpiry');
  const router = useRouter();

  const [tracksExpiry, setTracksExpiry] = useState(initialTracksExpiry);
  const [alertDays, setAlertDays] = useState<string>(
    initialExpiryAlertDaysOverride?.toString() ?? '',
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
    const parsed = parseInt(alertDays, 10);
    const value = isNaN(parsed) ? null : parsed;
    startTransition(async () => {
      await updateProductAction(productId, {
        basicInfo: { expiryAlertDaysOverride: value },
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
        <Switch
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
              {t('expiryAlertDaysOverride.description')}
            </span>
          </div>
          <Input
            type="number"
            min={1}
            step={1}
            className="w-24 text-right"
            value={alertDays}
            placeholder="—"
            onChange={(e) => setAlertDays(e.target.value)}
            onBlur={handleAlertDaysBlur}
            disabled={isPending}
          />
        </div>
      )}
    </div>
  );
}
