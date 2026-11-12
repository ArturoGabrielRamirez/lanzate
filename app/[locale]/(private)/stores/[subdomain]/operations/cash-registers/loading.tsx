import { CashRegistersListSkeleton } from '@/features/cash-registers/components/admin/cash-registers-list-skeleton';

/** Loading state of the cash-registers page: the same frame as the loaded one. */
export default function CashRegistersLoading() {
  return <CashRegistersListSkeleton />;
}
