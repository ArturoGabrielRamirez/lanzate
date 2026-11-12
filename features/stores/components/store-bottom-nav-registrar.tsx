"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { canSeeCashRegistersScreen } from "@/features/cash-registers/utils/can-see-cash-registers-screen";
import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { buildStoreNavConfig } from "@/features/stores/constants/bottom-nav-store.constants";
import type { StoreBottomNavRegistrarProps } from "@/features/stores/types";
import { usePathname } from "@/i18n/navigation";

export function StoreBottomNavRegistrar({
  subdomain,
  storeId,
  accessContext,
}: StoreBottomNavRegistrarProps) {
  const { setOverrideConfig } = useBottomNav();
  const pathname = usePathname();
  const t = useTranslations('store.bottomNav');

  const storeBase =
    pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segment = afterBase.replace(/^\//, "").split("/")[0] ?? "";

  // "Cajas": release flag + owner, can_manage_branches or can_supervise_cash_registers.
  const showCashRegisters = canSeeCashRegistersScreen(storeId, accessContext);

  useEffect(() => {
    setOverrideConfig(
      buildStoreNavConfig(storeBase, segment, {
        showCashRegisters,
        labels: {
          back: t('back'),
          general: t('general'),
          home: t('home'),
          myStore: t('myStore'),
          products: t('products'),
          orders: t('orders'),
          operations: t('operations'),
          categories: t('categories'),
          branches: t('branches'),
          cashRegisters: t('cashRegisters'),
          suppliers: t('suppliers'),
          supplierOrders: t('supplierOrders'),
          settings: t('settings'),
          history: t('history'),
          generalSettings: t('generalSettings'),
          paymentSettings: t('paymentSettings'),
          posSettings: t('posSettings'),
          legalSettings: t('legalSettings'),
        },
      })
    );
    return () => setOverrideConfig(null);
  }, [storeBase, segment, setOverrideConfig, t, showCashRegisters]);

  return null;
}
