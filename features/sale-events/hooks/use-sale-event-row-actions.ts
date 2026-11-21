'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { archiveSaleEventAction } from '@/features/sale-events/actions/archive-sale-event.action';
import { pauseSaleEventAction } from '@/features/sale-events/actions/pause-sale-event.action';
import { resumeSaleEventAction } from '@/features/sale-events/actions/resume-sale-event.action';
import {
  FLYER_ALLOWED_DISPLAY_STATUSES,
  SALE_EVENT_ERROR_MESSAGES,
  SALE_EVENT_SUCCESS_MESSAGES,
} from '@/features/sale-events/constants';
import type { SaleEventRowActionsState, SaleEventWithProducts } from '@/features/sale-events/types';
import { deriveSaleEventDisplayStatus } from '@/features/sale-events/utils';

type StatusAction = typeof pauseSaleEventAction;

/**
 * What a campaign row of the admin list can do, from its display status, and the
 * pause / resume / archive handlers with their toasts. Shared by the desktop
 * buttons and the mobile menu of SaleEventCardRow.
 */
export function useSaleEventRowActions(event: SaleEventWithProducts, subdomain: string): SaleEventRowActionsState {
  const tGlobal = useTranslations();
  const [isPending, startTransition] = useTransition();

  const displayStatus = deriveSaleEventDisplayStatus({
    status: event.status,
    startAt: event.startAt,
    endAt: event.endAt,
  });
  const isArchived = displayStatus === 'ARCHIVED';

  function run(action: StatusAction, successMessage: string) {
    startTransition(async () => {
      const result = await action(event.id, subdomain);
      if (result.hasError) {
        toast.error(tGlobal(result.message ?? SALE_EVENT_ERROR_MESSAGES.ACTION_FAILED));
      } else {
        toast.success(tGlobal(successMessage));
      }
    });
  }

  return {
    displayStatus,
    canEdit: !isArchived,
    canGenerateFlyer: FLYER_ALLOWED_DISPLAY_STATUSES.has(displayStatus),
    canPause: displayStatus === 'RUNNING' || displayStatus === 'SCHEDULED',
    canResume: displayStatus === 'PAUSED' || isArchived,
    canArchive: !isArchived,
    isPending,
    pause: () => run(pauseSaleEventAction, SALE_EVENT_SUCCESS_MESSAGES.PAUSED),
    resume: () => run(resumeSaleEventAction, SALE_EVENT_SUCCESS_MESSAGES.RESUMED),
    archive: () => run(archiveSaleEventAction, SALE_EVENT_SUCCESS_MESSAGES.ARCHIVED),
  };
}
