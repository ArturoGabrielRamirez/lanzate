import { CashShiftsHistorySkeleton } from '@/features/cash-registers/components/admin/cash-shifts-history-skeleton';

/** Loading state of the "Historial de turnos" page: the same frame as the loaded one. */
export default function CashShiftsLoading() {
  return <CashShiftsHistorySkeleton />;
}
