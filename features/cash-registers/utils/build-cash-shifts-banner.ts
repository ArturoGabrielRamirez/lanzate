import type { CashShiftsBannerTranslate } from '@/features/cash-registers/types/cash-shifts-banner.types';
import type { ListBannerSpec } from '@/features/global/types/list-banner.types';

/** Without a translator the keys themselves are the texts (enough to know which banner it is). */
const keyAsText: CashShiftsBannerTranslate = (key) => key;

/**
 * The notice above the shift history: there are unclosed "choque sin conexión" shifts (they are
 * not in the history until closed). Nothing when there are none. The action goes to the cash
 * registers screen, where the card to close them lives. `t` is the translator of
 * `store.cashRegisters.history`.
 */
export function buildCashShiftsBanner(
  conflictCount: number,
  cashRegistersHref: string,
  t: CashShiftsBannerTranslate = keyAsText,
): ListBannerSpec | null {
  if (conflictCount <= 0) return null;

  const values = { count: conflictCount };
  return {
    variant: 'warning',
    title: t('bannerConflictTitle', values),
    message: t('bannerConflictMessage', values),
    action: { label: t('bannerConflictAction', values), href: cashRegistersHref },
  };
}
