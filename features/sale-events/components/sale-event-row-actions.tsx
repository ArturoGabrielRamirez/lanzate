'use client';

import { useState, useTransition } from 'react';

import { Archive, Pause, Pencil, Play } from 'lucide-react';
import { toast } from 'sonner';

import { archiveSaleEventAction } from '@/features/sale-events/actions/archive-sale-event.action';
import { pauseSaleEventAction } from '@/features/sale-events/actions/pause-sale-event.action';
import { resumeSaleEventAction } from '@/features/sale-events/actions/resume-sale-event.action';
import { EditSaleEventDialog } from '@/features/sale-events/components/edit-sale-event-dialog';
import type { SaleEventRowActionsProps } from '@/features/sale-events/types';
import { deriveSaleEventDisplayStatus } from '@/features/sale-events/utils';
import { Button } from '@/features/global/components/button/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu';
import { MoreHorizontal } from 'lucide-react';

export function SaleEventRowActions({ event, storeId, subdomain }: SaleEventRowActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const displayStatus = deriveSaleEventDisplayStatus({
    status: event.status,
    startAt: event.startAt,
    endAt: event.endAt,
  });

  const isArchived = displayStatus === 'ARCHIVED';

  function handlePause() {
    startTransition(async () => {
      const result = await pauseSaleEventAction(event.id, subdomain);
      if (result.hasError) {
        toast.error('No se pudo pausar la campaña');
      } else {
        toast.success('Campaña pausada');
      }
    });
  }

  function handleResume() {
    startTransition(async () => {
      const result = await resumeSaleEventAction(event.id, subdomain);
      if (result.hasError) {
        toast.error('No se pudo reactivar la campaña');
      } else {
        toast.success('Campaña reactivada');
      }
    });
  }

  function handleArchive() {
    startTransition(async () => {
      const result = await archiveSaleEventAction(event.id, subdomain);
      if (result.hasError) {
        toast.error('No se pudo archivar la campaña');
      } else {
        toast.success('Campaña archivada');
      }
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Acciones de campaña"
            disabled={isPending}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!isArchived && (
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Pencil className="size-4 mr-2" />
              Editar
            </DropdownMenuItem>
          )}
          {(displayStatus === 'RUNNING' || displayStatus === 'SCHEDULED') && (
            <DropdownMenuItem onClick={handlePause} disabled={isPending}>
              <Pause className="size-4 mr-2" />
              Pausar
            </DropdownMenuItem>
          )}
          {(displayStatus === 'PAUSED' || displayStatus === 'ARCHIVED') && (
            <DropdownMenuItem onClick={handleResume} disabled={isPending}>
              <Play className="size-4 mr-2" />
              Reactivar
            </DropdownMenuItem>
          )}
          {!isArchived && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleArchive}
                disabled={isPending}
                className="text-destructive focus:text-destructive"
              >
                <Archive className="size-4 mr-2" />
                Archivar
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <EditSaleEventDialog
        event={event}
        storeId={storeId}
        subdomain={subdomain}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </>
  );
}
