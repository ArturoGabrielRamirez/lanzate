import { permanentRedirect } from 'next/navigation';

import type { CashShiftDetailPageProps } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Old address of a shift's detail. It moved to `operations/cash-shifts/[shiftId]`
 * with the "Historial de turnos" page; the close emails already sent still
 * link here, so it only redirects.
 */
export default async function LegacyCashShiftDetailPage({ params }: CashShiftDetailPageProps) {
  const { locale, subdomain, shiftId } = await params;
  permanentRedirect(`/${locale}/stores/${subdomain}/operations/cash-shifts/${shiftId}`);
}
