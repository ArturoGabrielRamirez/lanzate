import {
  CASH_REGISTERS_PREVIEW_STORE_IDS,
  CASH_REGISTERS_RELEASED,
} from '@/features/cash-registers/constants/cash-registers-release.constants';

/**
 * Whether a store can see and use cash registers (spec §4.18): every store once
 * the feature is released, only the preview stores before that. Pure, so the
 * server and the client answer the same.
 */
export function isCashRegistersAvailable(storeId: string): boolean {
  return CASH_REGISTERS_RELEASED || CASH_REGISTERS_PREVIEW_STORE_IDS.includes(storeId);
}
