"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { buildStoreFloatingNavConfig } from "@/features/stores/constants/floating-nav-store.config";
import type { StoreFloatingNavRegistrarProps } from "@/features/stores/types";
import { usePathname } from "@/i18n/navigation";

/** Overrides the floating toolbar's config with the store's while inside a store. */
export function StoreFloatingNavRegistrar({ subdomain, storeId, accessContext }: StoreFloatingNavRegistrarProps) {
  const { setOverrideToolbarConfig } = useBottomNav();
  const pathname = usePathname();
  const t = useTranslations("store.sidebar");
  const tLayout = useTranslations("layout.bottomNav");

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const [segment = "", subsegment = "", subsubsegment = ""] = afterBase.replace(/^\//, "").split("/");

  useEffect(() => {
    setOverrideToolbarConfig(
      buildStoreFloatingNavConfig({
        storeBase,
        segment,
        subsegment,
        subsubsegment,
        storeId,
        accessContext,
        labels: {
          myStore: t("myStore"),
          products: t("products"),
          orders: t("orders"),
          history: t("history"),
          analytics: t("analytics"),
          settings: t("settings"),
          newSale: tLayout("newSale"),
          subNav: {
            myStore: t("myStore"),
            products: t("products"),
            categories: t("categories"),
            branches: t("branches"),
            employees: t("employees"),
            cashRegisters: t("cashRegisters"),
            cashShifts: t("cashShifts"),
            suppliers: t("suppliers"),
            supplierOrders: t("supplierOrders"),
            expiry: t("expiry"),
            expiryReports: t("expiryReports"),
            promotions: t("promotions"),
            general: t("general"),
            payments: t("payments"),
            shipping: t("shipping"),
            pos: t("pos"),
            alerts: t("alerts"),
            appearance: t("appearance"),
            legal: t("legal"),
            danger: t("danger"),
            groupStore: t("groupStore"),
            groupSales: t("groupSales"),
            groupNotices: t("groupNotices"),
            analytics: t("analytics"),
            orders: t("orders"),
            history: t("history"),
            balance: t("balance"),
          },
        },
      }),
    );
  }, [storeBase, segment, subsegment, subsubsegment, storeId, accessContext, setOverrideToolbarConfig, t, tLayout]);

  // Cleared only on unmount (leaving the store), not on every path change, so the toolbar doesn't blink.
  useEffect(() => () => setOverrideToolbarConfig(null), [setOverrideToolbarConfig]);

  return null;
}
