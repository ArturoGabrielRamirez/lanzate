'use client';

/**
 * EditSaleEventDialog Component
 *
 * Dialog (desktop) / Drawer (mobile) for editing an existing sale event.
 * Pre-populates SaleEventForm with the event's current values.
 * Calls updateSaleEventAction on submit.
 */

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { updateSaleEventAction } from '@/features/sale-events/actions/update-sale-event.action';
import { SaleEventForm } from '@/features/sale-events/components/sale-event-form';
import { SALE_EVENT_ERROR_MESSAGES, SALE_EVENT_SUCCESS_MESSAGES } from '@/features/sale-events/constants';
import type { CreateSaleEventInput } from '@/features/sale-events/schemas';
import type { EditSaleEventDialogProps, SelectedProductDetail } from '@/features/sale-events/types';

function lowestPrice(variants: { price: number }[]): number | undefined {
  const prices = variants.map((v) => v.price).filter((p) => p > 0);
  return prices.length > 0 ? Math.min(...prices) : undefined;
}

/**
 * Picked products for the form: whole products start in "All variants", and
 * products with picked variants start in "Pick variants" with those ticked (point 10).
 */
function toInitialSelectedProducts(event: EditSaleEventDialogProps['event']): SelectedProductDetail[] {
  const whole: SelectedProductDetail[] = event.saleEventProducts.map((sep) => ({
    id: sep.productId,
    name: sep.product.name,
    price: lowestPrice(sep.product.variants),
    variants: sep.product.variants,
    mode: 'all',
    selectedVariantIds: [],
  }));

  const picked = new Map<string, SelectedProductDetail>();
  for (const sev of event.saleEventVariants) {
    const product = sev.variant.product;
    const entry = picked.get(product.id) ?? {
      id: product.id,
      name: product.name,
      price: lowestPrice(product.variants),
      variants: product.variants,
      mode: 'some' as const,
      selectedVariantIds: [],
    };
    entry.selectedVariantIds.push(sev.variantId);
    picked.set(product.id, entry);
  }

  return [...whole, ...picked.values()];
}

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
   * Decimal fields are serialized to numbers; startAt/endAt to the calendar
   * date they fall on in Argentina (D6) — the form's date inputs show that,
   * not the instant's UTC or browser-local date.
   */
  const defaultValues: Partial<CreateSaleEventInput> = {
    name: event.name,
    discountType: event.discountType,
    value: typeof event.value === 'object' && 'toNumber' in event.value
      ? (event.value as { toNumber: () => number }).toNumber()
      : (event.value as unknown as number),
    combinable: event.combinable,
    scope: event.scope,
    startAt: formatDateInTimeZone(new Date(event.startAt)),
    endAt: event.endAt ? formatDateInTimeZone(new Date(event.endAt)) : undefined,
    productIds: event.saleEventProducts.map((sep) => sep.productId),
    variantIds: event.saleEventVariants.map((sev) => sev.variantId),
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
        <DialogBody>

          <SaleEventForm
            storeId={storeId}
            defaultValues={defaultValues}
            initialSelectedProducts={toInitialSelectedProducts(event)}
            onSubmit={handleSubmit}
            isPending={isPending}
          />

          <DialogFooter>
            <CancelButton
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              label={t('form.cancel')}
            />
            <Button
              type="submit"
              form="sale-event-form"
              disabled={isPending}
            >
              {isPending ? t('form.pendingEdit') : t('form.submitEdit')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
