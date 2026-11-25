import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { CashShiftsHistory } from '@/features/cash-registers/components/admin/cash-shifts-history';
import { getCashRegistersScreenData } from '@/features/cash-registers/data/get-cash-registers-screen.data';
import { listCashShiftCashiersData } from '@/features/cash-registers/data/list-cash-shift-cashiers.data';
import type { CashRegistersPageProps } from '@/features/cash-registers/types/cash-registers.types';
import { canSeeCashShiftsScreen } from '@/features/cash-registers/utils/can-see-cash-shifts-screen';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.sidebar');
  return { title: t('cashShifts') };
}

/**
 * Cash Shifts History Page (spec §6.3)
 *
 * The store's closed shifts, with search, filters and pagination. It used to
 * be the "Historial de turnos" tab of `operations/cash-registers`.
 *
 * Guard (spec §7, §4.18): the release flag, and a supervisor (the owner or
 * `can_supervise_cash_registers`, see `canSeeCashShiftsScreen`). Anything
 * else is `notFound()`, so outside the flag the route looks like it doesn't
 * exist. The rows are read by the client (`listCashShiftsAction`); this page
 * only brings the options of the filters.
 */
export default async function CashShiftsPage({ params }: CashRegistersPageProps) {
  const { subdomain } = await params;
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext || accessContext.store.deletedAt) notFound();

  const storeId = accessContext.store.id;
  if (!canSeeCashShiftsScreen(storeId, accessContext)) notFound();

  const [{ branches, registers }, cashiers] = await Promise.all([
    getCashRegistersScreenData(storeId, true),
    listCashShiftCashiersData(storeId),
  ]);

  return (
    <CashShiftsHistory storeId={storeId} subdomain={subdomain} branches={branches} registers={registers} cashiers={cashiers} />
  );
}
