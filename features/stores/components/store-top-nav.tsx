"use client";

import { useTranslations } from "next-intl";

import { SectionTopNav } from "@/features/global/components/section-top-nav/section-top-nav";
import {
  SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
} from "@/features/global/constants/section-layout.constants";
import type { SectionTopNavItem } from "@/features/global/types/section-top-nav.types";
import { ONBOARDING_IDS } from "@/features/onboarding/constants/onboarding-ids";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import { useStoreSidebar } from "@/features/stores/hooks/use-store-sidebar";
import type { StoreTopNavItem, StoreTopNavProps } from "@/features/stores/types/components";
import { canSeeStoreSection } from "@/features/stores/utils/store-section-nav";
import { usePathname } from "@/i18n/navigation";

export function StoreTopNav({ subdomain, accessContext }: StoreTopNavProps) {
  const pathname = usePathname();
  const t = useTranslations("store.sidebar");
  const { collapsed } = useStoreSidebar();

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segment = afterBase.replace(/^\//, "").split("/")[0] ?? "";

  const allItems: StoreTopNavItem[] = [
    {
      key: "operations",
      label: t("myStore"),
      href: storeBase,
      active: segment === "" || segment === "operations",
      shortcut: "1",
      visible: true,
    },
    {
      key: "products",
      label: t("products"),
      href: `${storeBase}/products`,
      active: segment === "products",
      shortcut: "2",
      visible: canSeeStoreSection(accessContext, "products"),
    },
    {
      key: "orders",
      label: t("orders"),
      href: `${storeBase}/orders`,
      active: segment === "orders",
      shortcut: "3",
      visible: canSeeStoreSection(accessContext, "orders"),
    },
    {
      key: "history",
      label: t("history"),
      href: `${storeBase}/history`,
      active: segment === "history",
      shortcut: "4",
      visible: canSeeStoreSection(accessContext, "history"),
    },
    {
      key: "analytics",
      label: t("analytics"),
      href: `${storeBase}/analytics`,
      active: segment === "analytics",
      shortcut: "5",
      visible: canSeeStoreSection(accessContext, "analytics"),
    },
    {
      key: "settings",
      label: t("settings"),
      href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,
      active: segment === "settings",
      shortcut: "6",
      visible: canSeeStoreSection(accessContext, "settings"),
    },
  ];

  const onboardingIdByKey: Partial<Record<SectionTopNavItem["key"], string>> = {
    products: ONBOARDING_IDS.operationsProductsTab,
    orders: ONBOARDING_IDS.operationsOrdersTab,
    settings: ONBOARDING_IDS.operationsSettingsTab,
  };

  const items: SectionTopNavItem[] = allItems
    .filter((item) => item.visible)
    .map(({ key, label, href, active, shortcut }) => ({ key, label, href, active, shortcut, id: onboardingIdByKey[key] }));

  return (
    <SectionTopNav
      items={items}
      sidebarWidthClassName={collapsed ? SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME : SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME}
    />
  );
}
