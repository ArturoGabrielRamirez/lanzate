"use client";

import { useTranslations } from "next-intl";

import type { SidebarAccessContext, StoreEmployeePermissions } from "@/features/employees/types/employee.types";
import { Container } from "@/features/global/components/container";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { cn } from "@/features/shadcn/utils/cn";
import { StoreNotifierButton } from "@/features/stores/components/store-notifier-button";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import { TAB_ACTIVE_CLASS, TAB_CLASS, TAB_INACTIVE_CLASS } from "@/features/stores/constants/store-top-nav.constants";
import type { StoreTopNavProps, TopNavItem } from "@/features/stores/types/components";
import { Link, usePathname } from "@/i18n/navigation";

function canSeeTab(
  accessContext: SidebarAccessContext | undefined,
  permissions: (keyof StoreEmployeePermissions)[],
): boolean {
  if (!accessContext || accessContext.isOwner) return true;
  return permissions.some((p) => accessContext.permissions[p]);
}

export function StoreTopNav({ subdomain, notificationsData, accessContext }: StoreTopNavProps) {
  const pathname = usePathname();
  const t = useTranslations("store.sidebar");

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
      visible: canSeeTab(accessContext, ["can_create_products", "can_update_products", "can_manage_stock"]),
    },
    {
      key: "orders",
      label: t("orders"),
      href: `${storeBase}/orders`,
      active: segment === "orders",
      shortcut: "3",
      visible: canSeeTab(accessContext, ["can_create_orders", "can_update_orders", "can_process_refunds"]),
    },
    {
      key: "promotions",
      label: t("promotions"),
      href: `${storeBase}/promotions`,
      active: segment === "promotions",
      shortcut: "4",
      visible: canSeeTab(accessContext, ["can_manage_promotions"]),
    },
    {
      key: "history",
      label: t("history"),
      href: `${storeBase}/history`,
      active: segment === "history",
      shortcut: "5",
      visible: canSeeTab(accessContext, ["can_create_orders", "can_update_orders", "can_process_refunds", "can_view_reports"]),
    },
    {
      key: "analytics",
      label: t("analytics"),
      href: `${storeBase}/analytics`,
      active: segment === "analytics",
      shortcut: "6",
      visible: canSeeTab(accessContext, ["can_view_reports"]),
    },
    {
      key: "settings",
      label: t("settings"),
      href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,
      active: segment === "settings",
      shortcut: "7",
      visible: canSeeTab(accessContext, ["can_manage_store"]),
    },
  ];

  const items = allItems.filter((item) => item.visible);

  return (
    <div className="hidden lg:block border-b border-border bg-card/95 backdrop-blur-sm">
      <Container innerClassName="flex items-center border-x border-border px-4">
        <nav className="flex items-center gap-6 overflow-x-auto flex-1">
          {items.map((item) => (
            <Link
              key={item.key}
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
          <StoreNotifierButton notificationsData={notificationsData} subdomain={subdomain} />
        </div>
      </Container>
    </div>
  );
}
