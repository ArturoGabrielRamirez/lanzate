'use client';

/**
 * EditSaleEventDialog Component
 *
 * Dialog (desktop) / Drawer (mobile) for editing an existing sale event.
 * Pre-populates SaleEventForm with the event's current values.
 * Calls updateSaleEventAction on submit.
 */

import { useTransition } from 'react';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { updateSaleEventAction } from '@/features/sale-events/actions/update-sale-event.action';
import { SALE_EVENT_ERROR_MESSAGES, SALE_EVENT_SUCCESS_MESSAGES } from '@/features/sale-events/constants';
import { SaleEventForm } from '@/features/sale-events/components/sale-event-form';
import type { EditSaleEventDialogProps } from '@/features/sale-events/types';
import type { CreateSaleEventInput } from '@/features/sale-events/schemas';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';

export function EditSaleEventDialog({
  event,
  storeId,
  subdomain,
  open,
  onOpenChange,
}: EditSaleEventDialogProps) {
  const t = useTranslations('store.saleEvents');
  const tGlobal = useTranslations();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(data: CreateSaleEventInput) {
    startTransition(async () => {
      const result = await updateSaleEventAction(event.id, subdomain, data as Record<string, unknown>);
      if (result.hasError) {
        toast.error(tGlobal(result.message ?? SALE_EVENT_ERROR_MESSAGES.UPDATE_FAILED));
        return;
      }
      toast.success(tGlobal(SALE_EVENT_SUCCESS_MESSAGES.UPDATED));
      onOpenChange(false);
    });
  }

  /**
   * Build default values from the existing event.
   * Decimal fields are serialized to numbers, Date fields to Date objects.
   */
  const defaultValues: Partial<CreateSaleEventInput> = {
    name: event.name,
    discountType: event.discountType,
    value: typeof event.value === 'object' && 'toNumber' in event.value
      ? (event.value as { toNumber: () => number }).toNumber()
      : (event.value as unknown as number),
    scope: event.scope,
    startAt: new Date(event.startAt),
    endAt: event.endAt ? new Date(event.endAt) : undefined,
    productIds: event.saleEventProducts.map((sep) => sep.productId),
    bundleId: event.bundleId ?? undefined,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="size-5" />
            {t('form.titleEdit')}
          </DialogTitle>
          <DialogDescription>
            {t('form.editDescription')}
          </DialogDescription>
        </DialogHeader>

        <SaleEventForm
          storeId={storeId}
          subdomain={subdomain}
          defaultValues={defaultValues}
          initialSelectedProducts={event.saleEventProducts.map((sep) => {
            const prices = sep.product.variants
              .map((v) => v.price.toNumber())
              .filter((p) => p > 0);
            return {
              id: sep.productId,
              name: sep.product.name,
              price: prices.length > 0 ? Math.min(...prices) : undefined,
            };
          })}
          onSubmit={handleSubmit}
          isPending={isPending}
        />

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {t('form.cancel')}
          </Button>
          <Button
            type="submit"
            form="sale-event-form"
            disabled={isPending}
          >
            {isPending ? t('form.pendingEdit') : t('form.submitEdit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
