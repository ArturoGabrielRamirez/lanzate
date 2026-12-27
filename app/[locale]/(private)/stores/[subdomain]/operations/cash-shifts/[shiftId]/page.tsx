import { History } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { CashShiftDetail } from '@/features/cash-registers/components/admin/cash-shift-detail';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import { getCashShiftDetailService } from '@/features/cash-registers/services/get-cash-shift-detail.service';
import type { CashShiftDetailPageProps } from '@/features/cash-registers/types/cash-registers.types';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { ContainerInner } from '@/features/global/components/container';
import { StoreDetailPageHeader } from '@/features/stores/components/store-detail-page-header';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.cashRegisters.shiftDetail');
  return { title: t('pageTitle') };
}

/**
 * Cash Shift Detail Page (spec §6.3, §7, stage 13)
 *
 * Guard, everything answering `notFound()` so the route looks like it doesn't
 * exist: store access; the release flag (§4.18); and §7 — only a supervisor
 * (the owner included) sees a shift's detail, open or closed
 * (`getCashShiftDetailService`; Horacio's decision of 2026-11-14: not even
 * the cashier of their own open shift).
 *
 * Own header with breadcrumbs back to "Historial de turnos" (like the branch
 * detail), not the one the store layout builds from the pathname.
 */
export default async function CashShiftDetailPage({ params }: CashShiftDetailPageProps) {
  const { subdomain, shiftId, locale } = await params;
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext || accessContext.store.deletedAt) notFound();

  const storeId = accessContext.store.id;
  if (!isCashRegistersAvailable(storeId)) notFound();

  const actor = getCashActorContext(accessContext);
  const detail = await getCashShiftDetailService({
    shiftId,
    storeId,
    viewerIsSupervisor: actor.isSupervisor,
  });
  if (!detail) notFound();

  const [tHeader, tDetail] = await Promise.all([
    getTranslations('store.storePageHeader'),
    getTranslations('store.cashRegisters.shiftDetail'),
  ]);
  const storeBase = `/${locale}/stores/${subdomain}`;
  const title = tDetail('headerTitle', { register: detail.registerName, date: formatShiftOpenedAt(detail.openedAt) });

  return (
    <ContainerInner className="flex grow flex-col">
      <StoreDetailPageHeader
        locale={locale}
        subdomain={subdomain}
        title={title}
        icon={<History className="size-4" />}
        additionalCrumbs={[
          { label: tHeader('operations'), href: `${storeBase}/operations` },
          { label: tHeader('cashShifts'), href: `${storeBase}/operations/cash-shifts` },
          { label: title },
        ]}
      />

      <CashShiftDetail detail={detail} subdomain={subdomain} canSupervise={actor.isSupervisor} />
    </ContainerInner>
  );
}
