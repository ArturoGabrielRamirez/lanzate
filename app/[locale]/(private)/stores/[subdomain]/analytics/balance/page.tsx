import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { BalancePageContent } from '@/features/cash-registers/components/balance/balance-page-content';
import { listBalanceRegistersData } from '@/features/cash-registers/data/balance/list-balance-registers.data';
import { listCashShiftCashiersData } from '@/features/cash-registers/data/list-cash-shift-cashiers.data';
import { balanceFiltersSchema } from '@/features/cash-registers/schemas/balance-filters.schema';
import { getBalanceReportService, resolveBalanceFilters } from '@/features/cash-registers/services/get-balance-report.service';
import type { BalancePageProps } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { ContainerInner } from '@/features/global/components/container';
import { ErrorState } from '@/features/global/components/error-state/error-state';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { getStoreBranchesData } from '@/features/stores/data/get-store-branches.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.analytics.balance');
  return { title: t('pageTitle'), description: t('pageDescription') };
}

/**
 * Balance Page (stage 17, spec §4.14, §6.3)
 *
 * Guard, everything answering `notFound()` so the route looks like it doesn't
 * exist: store access (closed store included); the release flag (§4.18); and
 * the permission (§7: `can_view_reports`, the owner always).
 *
 * The filters come from the URL (`balanceFiltersSchema`, which never rejects;
 * defaults: the last 7 Argentine days, all branches). The report and the
 * filters' options are read in parallel; if the report fails, an
 * `ErrorState` with "Reintentar" instead of the route's error page.
 */
export default async function BalancePage({ params, searchParams }: BalancePageProps) {
  const { subdomain } = await params;
  const rawFilters = await searchParams;
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext || accessContext.store.deletedAt) notFound();

  const storeId = accessContext.store.id;
  if (!isCashRegistersAvailable(storeId)) notFound();
  if (!accessContext.isOwner && !accessContext.permissions.can_view_reports) notFound();

  const filters = resolveBalanceFilters(balanceFiltersSchema.cast(rawFilters, { stripUnknown: true }), new Date());

  const [report, branches, registers, cashiers] = await Promise.all([
    getBalanceReportService(storeId, filters).catch((error: unknown) => {
      console.error('[balance] report failed', error);
      return null;
    }),
    getStoreBranchesData(storeId),
    listBalanceRegistersData(storeId),
    listCashShiftCashiersData(storeId),
  ]);

  if (!report) {
    const t = await getTranslations('store.analytics.balance');
    return (
      <ContainerInner className="flex grow flex-col">
        <ErrorState title={t('loadError')} />
      </ContainerInner>
    );
  }

  return (
    <ContainerInner className="flex grow flex-col">
      <BalancePageContent
        report={report}
        subdomain={subdomain}
        storeId={storeId}
        branches={branches.map((branch) => ({ id: branch.id, name: branch.name }))}
        registers={registers}
        cashiers={cashiers}
      />
    </ContainerInner>
  );
}
