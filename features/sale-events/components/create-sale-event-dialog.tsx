'use client';

/**
 * CreateSaleEventDialog Component
 *
 * Dialog (desktop) / Drawer (mobile) for creating a new sale event.
 * Delegates form rendering to SaleEventForm and calls createSaleEventAction on submit.
 */

import { useTransition } from 'react';

import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { createSaleEventAction } from '@/features/sale-events/actions/create-sale-event.action';
import { SALE_EVENT_ERROR_MESSAGES, SALE_EVENT_SUCCESS_MESSAGES } from '@/features/sale-events/constants';
import { SaleEventForm } from '@/features/sale-events/components/sale-event-form';
import type { CreateSaleEventDialogProps } from '@/features/sale-events/types';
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

export function CreateSaleEventDialog({
  storeId,
  subdomain,
  open,
  onOpenChange,
}: CreateSaleEventDialogProps) {
  const t = useTranslations('store.saleEvents');
  const tGlobal = useTranslations();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(data: CreateSaleEventInput) {
    startTransition(async () => {
      const result = await createSaleEventAction(subdomain, data as Record<string, unknown>);
      if (result.hasError) {
        toast.error(tGlobal(result.message ?? SALE_EVENT_ERROR_MESSAGES.CREATE_FAILED));
        return;
      }
      toast.success(tGlobal(SALE_EVENT_SUCCESS_MESSAGES.CREATED));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="size-5" />
            {t('form.titleCreate')}
          </DialogTitle>
          <DialogDescription>
            {t('form.createDescription')}
          </DialogDescription>
        </DialogHeader>

        <SaleEventForm
          storeId={storeId}
          subdomain={subdomain}
          onSubmit={handleSubmit}
          isPending={isPending}
          draftKey={`sale-event-draft-${storeId}`}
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
            {isPending ? t('form.pendingCreate') : t('form.submitCreate')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
