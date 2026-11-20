'use client';

import { useState } from 'react';

import { CloseForeignCashShiftDialog } from '@/features/cash-registers/components/admin/close-foreign-cash-shift-dialog';
import { StaleShiftsCard } from '@/features/cash-registers/components/admin/stale-shifts-card';
import type { StaleShiftsHomeCardProps } from '@/features/cash-registers/types/cash-registers.types';
import { useRouter } from '@/i18n/navigation';

/**
 * Stale Shifts Home Card (stage 15, spec §4.13, S11)
 *
 * The owner's home version of the cash-registers screen's card: the same
 * `StaleShiftsCard` (shifts open for more than 24 h, each with its detail
 * link and "Cerrar turno"), plus the close dialog it opens, since the home
 * has no screen state of its own. Renders nothing when there are no stale
 * shifts. After closing one the route is refreshed so the card updates.
 */
export function StaleShiftsHomeCard({ shifts, storeId, subdomain }: StaleShiftsHomeCardProps) {
  const router = useRouter();
  const [closeShiftId, setCloseShiftId] = useState<string | null>(null);

  if (shifts.length === 0) return null;

  return (
    <div className="mb-4">
      <StaleShiftsCard shifts={shifts} subdomain={subdomain} onCloseShift={setCloseShiftId} />

      {closeShiftId && (
        <CloseForeignCashShiftDialog
          key={closeShiftId}
          shiftId={closeShiftId}
          storeId={storeId}
          subdomain={subdomain}
          onOpenChange={(open) => {
            if (open) return;
            setCloseShiftId(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
