'use client';

/**
 * CreateSaleEventDialog Component
 *
 * Dialog (desktop) / Drawer (mobile) for creating a new sale event.
 * Delegates form rendering to SaleEventForm and calls createSaleEventAction on submit.
 */

import { useTransition } from 'react';

import { Tag } from 'lucide-react';
import { toast } from 'sonner';

import { createSaleEventAction } from '@/features/sale-events/actions/create-sale-event.action';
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
  const [isPending, startTransition] = useTransition();

  function handleSubmit(data: CreateSaleEventInput) {
    startTransition(async () => {
      const result = await createSaleEventAction(subdomain, data as Record<string, unknown>);
      if (result.hasError) {
        toast.error(result.message ?? 'No se pudo crear la campaña');
        return;
      }
      toast.success('Campaña creada con éxito');
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="size-5" />
            Nueva campaña
          </DialogTitle>
          <DialogDescription>
            Configurá los detalles de tu campaña de descuento.
          </DialogDescription>
        </DialogHeader>

        <SaleEventForm
          storeId={storeId}
          subdomain={subdomain}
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
            Cancelar
          </Button>
          <Button
            type="submit"
            form="sale-event-form"
            disabled={isPending}
          >
            {isPending ? 'Creando…' : 'Crear campaña'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
