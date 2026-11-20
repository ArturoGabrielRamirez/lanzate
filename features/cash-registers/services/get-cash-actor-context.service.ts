import type { CashActorContext } from '@/features/cash-registers/types/cash-registers.types';
import type { StoreAccessContext } from '@/features/employees/types/employee.types';

/**
 * Get Cash Actor Context
 *
 * Derives the cash-registers-specific view of a `StoreAccessContext` (spec
 * §4.0): `isSupervisor = isOwner || can_supervise_cash_registers`, and the
 * owner has everything (R5) — no permission check ever rejects the owner.
 */
export function getCashActorContext(access: StoreAccessContext): CashActorContext {
  if (access.isOwner) {
    return { isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };
  }

  return {
    isOwner: false,
    canOperate: access.permissions.can_operate_cash_register,
    canRecordMovements: access.permissions.can_record_cash_movements,
    isSupervisor: access.permissions.can_supervise_cash_registers,
  };
}
