import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { CashShiftReceipt } from '@/features/cash-registers/components/print/cash-shift-receipt';
import { getCashShiftReceiptData } from '@/features/cash-registers/data/get-cash-shift-receipt.data';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { CashShiftPrintPageProps } from '@/features/cash-registers/types/cash-registers.types';
import { canViewCashShiftReceipt } from '@/features/cash-registers/utils/can-view-cash-shift-receipt';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { PrintPageShell } from '@/features/sales/components/print/print-page-shell';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

/**
 * Cash Shift Closing Ticket (requirements S12, spec §6.3, stage 12)
 *
 * Guard, everything answering `notFound()` so the route looks like it does not
 * exist: store access; the release flag (§4.18); a shift of this store that is
 * already closed (it is the closing ticket); and §7 — its cashier, whoever
 * closed it, or a supervisor (the owner included).
 */
export default async function CashShiftPrintPage({ params }: CashShiftPrintPageProps) {
  const { subdomain, shiftId } = await params;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext || accessContext.store.deletedAt) notFound();

  const storeId = accessContext.store.id;
  if (!isCashRegistersAvailable(storeId)) notFound();

  const receipt = await getCashShiftReceiptData(shiftId, storeId);
  if (!receipt || receipt.closedAt === null) notFound();

  const actor = getCashActorContext(accessContext);
  const allowed = canViewCashShiftReceipt({
    viewerUserId: dbUser.id,
    isSupervisor: actor.isSupervisor,
    openedByUserId: receipt.openedByUserId,
    closedByUserId: receipt.closedByUserId,
  });
  if (!allowed) notFound();

  const t = await getTranslations('store.cashRegisters.receipt');

  return (
    <PrintPageShell title={t('toolbarTitle', { register: receipt.registerName })}>
      <CashShiftReceipt receipt={receipt} store={accessContext.store} />
    </PrintPageShell>
  );
}
