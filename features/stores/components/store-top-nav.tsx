"use client";

import { useTranslations } from "next-intl";

import { Container } from "@/features/global/components/container";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { ONBOARDING_IDS } from "@/features/onboarding/constants/onboarding-ids";
import { cn } from "@/features/shadcn/utils/cn";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import {
  STORE_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME,
  STORE_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
} from "@/features/stores/constants/store-sidebar.constants";
import {
  TAB_ACTIVE_CLASS,
  TAB_CLASS,
  TAB_INACTIVE_CLASS,
  TOP_NAV_BAR_CLASS,
  TOP_NAV_CORNER_MARK_CLASS,
  TOP_NAV_CORNER_MARK_END_CLASS,
  TOP_NAV_CORNER_MARK_SEAM_CLASS,
  TOP_NAV_CORNER_MARK_START_CLASS,
  TOP_NAV_INNER_CLASS,
} from "@/features/stores/constants/store-top-nav.constants";
import { useStoreSidebar } from "@/features/stores/hooks/use-store-sidebar";
import type { StoreTopNavProps, TopNavItem } from "@/features/stores/types/components";
import { canSeeStoreSection } from "@/features/stores/utils/store-section-nav";
import { Link, usePathname } from "@/i18n/navigation";

export function StoreTopNav({ subdomain, accessContext }: StoreTopNavProps) {
  const pathname = usePathname();
  const t = useTranslations("store.sidebar");
  const { collapsed } = useStoreSidebar();

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segment = afterBase.replace(/^\//, "").split("/")[0] ?? "";

  const allItems: (TopNavItem & { visible: boolean })[] = [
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

  const items = allItems.filter((item) => item.visible);

  const onboardingIdByKey: Partial<Record<TopNavItem['key'], string>> = {
    products: ONBOARDING_IDS.operationsProductsTab,
    orders: ONBOARDING_IDS.operationsOrdersTab,
    settings: ONBOARDING_IDS.operationsSettingsTab,
  };

  return (
    <div className={TOP_NAV_BAR_CLASS}>
      <Container innerClassName={TOP_NAV_INNER_CLASS} className="px-0">
        <span aria-hidden="true" className={cn(TOP_NAV_CORNER_MARK_CLASS, TOP_NAV_CORNER_MARK_START_CLASS)} />
        <span
          aria-hidden="true"
          className={cn(
            TOP_NAV_CORNER_MARK_CLASS,
            TOP_NAV_CORNER_MARK_SEAM_CLASS,
            collapsed ? STORE_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME : STORE_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
          )}
        />
        <span aria-hidden="true" className={cn(TOP_NAV_CORNER_MARK_CLASS, TOP_NAV_CORNER_MARK_END_CLASS)} />
        <nav className="flex items-center gap-2 overflow-x-auto flex-1">
          {items.map((item) => (
            <Link
              key={item.key}
              id={onboardingIdByKey[item.key]}
              href={item.href}
              className={cn(TAB_CLASS, item.active ? TAB_ACTIVE_CLASS : TAB_INACTIVE_CLASS)}
            >
              <span className="flex items-center gap-1.5">
                {item.label}
                <InlineShortcut keys={[item.shortcut]} className="ml-0" />
              </span>
            </Link>
          ))}
        </nav>
        <div className="ml-auto shrink-0 flex items-center py-1">
        </div>
      </Container>
    </div>
  );
}
