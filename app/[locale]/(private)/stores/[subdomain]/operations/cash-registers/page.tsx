import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { CashRegistersPageContent } from '@/features/cash-registers/components/admin/cash-registers-page-content';
import { STALE_CASH_SHIFT_AFTER_MS } from '@/features/cash-registers/constants/cash-registers.constants';
import { getCashRegistersScreenData } from '@/features/cash-registers/data/get-cash-registers-screen.data';
import { listStaleCashShiftsData } from '@/features/cash-registers/data/list-stale-cash-shifts.data';
import { listUnclosedConflictCashShiftsData } from '@/features/cash-registers/data/list-unclosed-conflict-cash-shifts.data';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { CashRegistersPageProps } from '@/features/cash-registers/types/cash-registers.types';
import { canSeeCashRegistersScreen } from '@/features/cash-registers/utils/can-see-cash-registers-screen';
import { parseCashRegisterListParams } from '@/features/cash-registers/utils/parse-cash-register-list-params';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.sidebar');

  return {
    title: tTitle('cashRegisters'),
  };
}

/**
 * Cash Registers Page (spec §6.3, stage 6)
 *
 * The store's registers, one page at a time: the filters, the sort and the page come
 * from the URL (`parseCashRegisterListParams`) and the server cuts the list. The cash settings
 * moved to `settings/pos` and the shift history to `operations/cash-shifts`.
 *
 * Guard (spec §7, §4.18): the store must be inside the release flag, and the
 * viewer must be the owner or have `can_manage_branches` or
 * `can_supervise_cash_registers`. Anything else is `notFound()`, on purpose:
 * outside the flag the route must look like it doesn't exist.
 *
 * Stage 13: supervisors (the owner included) also get the shifts open for
 * more than 24 h; nobody else reads them.
 *
 * Stage 19 (Horacio's decision (a)): supervisors also get the unclosed
 * `CONFLICT` shifts, in their own card. A stale one shows only there, not
 * twice.
 */
export default async function CashRegistersPage({ params, searchParams }: CashRegistersPageProps) {
  const { subdomain } = await params;
  const query = parseCashRegisterListParams(await searchParams);
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext || accessContext.store.deletedAt) notFound();

  const storeId = accessContext.store.id;
  if (!canSeeCashRegistersScreen(storeId, accessContext)) notFound();

  const actor = getCashActorContext(accessContext);
  const canConfigure = accessContext.isOwner || accessContext.permissions.can_manage_branches === true;

  const [{ settings, branches, registers, total, page, pageSize }, staleAndConflictShifts, conflictShifts] = await Promise.all([
    getCashRegistersScreenData(storeId, actor.isSupervisor, query),
    actor.isSupervisor ? listStaleCashShiftsData(storeId, STALE_CASH_SHIFT_AFTER_MS) : Promise.resolve([]),
    actor.isSupervisor ? listUnclosedConflictCashShiftsData(storeId) : Promise.resolve([]),
  ]);
  const conflictIds = new Set(conflictShifts.map((shift) => shift.id));
  const staleShifts = staleAndConflictShifts.filter((shift) => !conflictIds.has(shift.id));

  return (
    <CashRegistersPageContent
      storeId={storeId}
      settings={settings}
      branches={branches}
      registers={registers}
      total={total}
      page={page}
      pageSize={pageSize}
      canConfigure={canConfigure}
      canSupervise={actor.isSupervisor}
      canRecordMovements={actor.canRecordMovements}
      subdomain={subdomain}
      staleShifts={staleShifts}
      conflictShifts={conflictShifts}
    />
  );
}
