'use client';

import { useState, useTransition } from 'react';

import { Archive, ImageDown, MoreHorizontal, Pause, Pencil, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { archiveSaleEventAction } from '@/features/sale-events/actions/archive-sale-event.action';
import { pauseSaleEventAction } from '@/features/sale-events/actions/pause-sale-event.action';
import { resumeSaleEventAction } from '@/features/sale-events/actions/resume-sale-event.action';
import { SALE_EVENT_ERROR_MESSAGES, SALE_EVENT_SUCCESS_MESSAGES } from '@/features/sale-events/constants';
import { EditSaleEventDialog } from '@/features/sale-events/components/edit-sale-event-dialog';
import { GenerateFlyerDialog } from '@/features/sale-events/components/generate-flyer-dialog';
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

export function SaleEventRowActions({ event, storeId, subdomain }: SaleEventRowActionsProps) {
  const t = useTranslations('store.saleEvents');
  const tFlyer = useTranslations('store.saleEvents.flyer');
  const tGlobal = useTranslations();
  const [editOpen, setEditOpen] = useState(false);
  const [flyerOpen, setFlyerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const displayStatus = deriveSaleEventDisplayStatus({
    status: event.status,
    startAt: event.startAt,
    endAt: event.endAt,
  });

  const isArchived = displayStatus === 'ARCHIVED';
  const isFlyerAllowed =
    displayStatus === 'RUNNING' ||
    displayStatus === 'SCHEDULED' ||
    displayStatus === 'PAUSED';

  function handlePause() {
    startTransition(async () => {
      const result = await pauseSaleEventAction(event.id, subdomain);
      if (result.hasError) {
        toast.error(tGlobal(result.message ?? SALE_EVENT_ERROR_MESSAGES.ACTION_FAILED));
      } else {
        toast.success(tGlobal(SALE_EVENT_SUCCESS_MESSAGES.PAUSED));
      }
    });
  }

  function handleResume() {
    startTransition(async () => {
      const result = await resumeSaleEventAction(event.id, subdomain);
      if (result.hasError) {
        toast.error(tGlobal(result.message ?? SALE_EVENT_ERROR_MESSAGES.ACTION_FAILED));
      } else {
        toast.success(tGlobal(SALE_EVENT_SUCCESS_MESSAGES.RESUMED));
      }
    });
  }

  function handleArchive() {
    startTransition(async () => {
      const result = await archiveSaleEventAction(event.id, subdomain);
      if (result.hasError) {
        toast.error(tGlobal(result.message ?? SALE_EVENT_ERROR_MESSAGES.ACTION_FAILED));
      } else {
        toast.success(tGlobal(SALE_EVENT_SUCCESS_MESSAGES.ARCHIVED));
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
            aria-label={t('table.actions')}
            disabled={isPending}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!isArchived && (
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Pencil className="size-4 mr-2" />
              {t('actions.edit')}
            </DropdownMenuItem>
          )}
          {isFlyerAllowed && (
            <DropdownMenuItem onClick={() => setFlyerOpen(true)}>
              <ImageDown className="size-4 mr-2" />
              {tFlyer('generateMenuItem')}
            </DropdownMenuItem>
          )}
          {(displayStatus === 'RUNNING' || displayStatus === 'SCHEDULED') && (
            <DropdownMenuItem onClick={handlePause} disabled={isPending}>
              <Pause className="size-4 mr-2" />
              {t('actions.pause')}
            </DropdownMenuItem>
          )}
          {(displayStatus === 'PAUSED' || displayStatus === 'ARCHIVED') && (
            <DropdownMenuItem onClick={handleResume} disabled={isPending}>
              <Play className="size-4 mr-2" />
              {t('actions.resume')}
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
                {t('actions.archive')}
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

      <GenerateFlyerDialog
        event={event}
        subdomain={subdomain}
        open={flyerOpen}
        onOpenChange={setFlyerOpen}
      />
    </>
  );
}
