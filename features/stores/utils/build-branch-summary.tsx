import { Clock, CreditCard, Mail, Phone, Store, Truck } from 'lucide-react';

import type { DetailSummaryBadge, DetailSummaryCardProps } from '@/features/global/types/detail-summary-card.types';
import type { Translate } from '@/features/global/types/translate.types';
import type { SerializedBranch } from '@/features/stores/types/branch';
import type { BranchStockSummaryData } from '@/features/stores/types/branch-detail.types';
import { branchOpenBadgeVariant } from '@/features/stores/utils/branch-status-display';
import { getTodaySchedule, isOpenNow, parseOpeningHours } from '@/features/stores/utils/opening-hours.utils';

interface BuildBranchSummaryInput {
  branch: SerializedBranch;
  storeName: string;
  stockSummary: BranchStockSummaryData;
  /** Enabled payment methods of the branch. */
  paymentMethodCount: number;
}

/**
 * Props of the summary card at the top of the branch detail. `t` is the `store.branches` translator.
 * What the branch does not have (phone, email, channels, hours, payment methods) is left out.
 */
export function buildBranchSummary(
  { branch, storeName, stockSummary, paymentMethodCount }: BuildBranchSummaryInput,
  t: Translate,
): DetailSummaryCardProps {
  const isArchived = branch.deletedAt !== null;

  const hours = parseOpeningHours(branch.openingHours);
  const todaySchedule = getTodaySchedule(hours);
  const openNow = isOpenNow(todaySchedule);
  const todayHours = hours?.isOpen24Hours
    ? t('hours.open24Hours')
    : todaySchedule
      ? `${todaySchedule.openTime}–${todaySchedule.closeTime}`
      : null;

  const channels = [
    branch.supportsPickup ? t('detail.channelPickup') : null,
    branch.supportsDelivery ? t('detail.channelDelivery') : null,
  ].filter((channel): channel is string => channel !== null);

  const badges: DetailSummaryBadge[] = isArchived
    ? [{ label: t('detail.archivedBadge'), variant: 'outline' }]
    : [{ label: openNow ? t('detail.openNow') : t('detail.closedNow'), variant: branchOpenBadgeVariant(openNow) }];
  if (branch.isMain && !isArchived) {
    badges.push({ label: t('detail.mainBranchBadge'), variant: 'muted' });
  }

  return {
    tag: t('detail.summary.tag'),
    rev: (
      <>
        <Store className="size-3.5" /> {storeName}
      </>
    ),
    title: branch.name,
    subtitle: branch.address ?? t('noAddress'),
    badges,
    meta: [
      todayHours ? { icon: <Clock />, label: t('detail.summary.today'), value: todayHours } : null,
      channels.length > 0 ? { icon: <Truck />, value: channels.join(' · ') } : null,
      branch.phone ? { icon: <Phone />, value: branch.phone } : null,
      branch.email ? { icon: <Mail />, value: branch.email } : null,
      paymentMethodCount > 0
        ? { icon: <CreditCard />, value: t('detail.summary.paymentMethods', { count: paymentMethodCount }) }
        : null,
    ],
    figures: isArchived
      ? []
      : [
          {
            label: t('detail.summary.stockLabel'),
            value: stockSummary.totalUnits.toLocaleString('es-AR'),
            suffix: 'u.',
            caption: t('detail.summary.stockCaption', {
              products: stockSummary.distinctProducts,
              low: stockSummary.lowStockItems,
              out: stockSummary.outOfStockItems,
            }),
          },
        ],
  };
}
