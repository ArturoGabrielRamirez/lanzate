"use client";

import { useTranslations } from "next-intl";

import { Container } from "@/features/global/components/container";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { cn } from "@/features/shadcn/utils/cn";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import type { StoreTopNavProps } from "@/features/stores/types/components";
import { Link, usePathname } from "@/i18n/navigation";

interface TopNavItem {
  key: string;
  label: string;
  href: string;
  active: boolean;
  badge?: number;
  shortcut: string;
}

const TAB_CLASS = "shrink-0 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-medium transition-colors";
const TAB_ACTIVE_CLASS = "border-primary text-foreground text-primary";
const TAB_INACTIVE_CLASS = "border-transparent text-muted-foreground hover:text-foreground";

export function StoreTopNav({ subdomain, expiryAlertCount }: StoreTopNavProps) {
  const pathname = usePathname();
  const t = useTranslations("store.sidebar");

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segment = afterBase.replace(/^\//, "").split("/")[0] ?? "";

  const items: TopNavItem[] = [
    { key: "dashboard", label: t("dashboard"), href: storeBase, active: segment === "", shortcut: "1" },
    {
      key: "products",
      label: t("products"),
      href: `${storeBase}/products`,
      active: segment === "products",
      badge: expiryAlertCount,
      shortcut: "2",
    },
    { key: "orders", label: t("orders"), href: `${storeBase}/orders`, active: segment === "orders", shortcut: "3" },
    {
      key: "operations",
      label: t("operations"),
      href: `${storeBase}/operations/branches`,
      active: segment === "operations",
      shortcut: "4",
    },
    { key: "promotions", label: t("promotions"), href: `${storeBase}/promotions`, active: segment === "promotions", shortcut: "5" },
    { key: "history", label: t("history"), href: `${storeBase}/history`, active: segment === "history", shortcut: "6" },
    { key: "analytics", label: t("analytics"), href: `${storeBase}/analytics`, active: segment === "analytics", shortcut: "7" },
    {
      key: "settings",
      label: t("settings"),
      href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,
      active: segment === "settings",
      shortcut: "8",
    },
  ];

  return (
    <div className="hidden lg:block border-b bg-card dark:bg-sidebar-primary-foreground shadow-md dark:shadow-2xl">
      <Container innerClassName="flex items-center">
        <nav className="flex items-center gap-6 overflow-x-auto">
          {items.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={cn(TAB_CLASS, item.active ? TAB_ACTIVE_CLASS : TAB_INACTIVE_CLASS)}
            >
              <span className="flex items-center gap-1.5">
                {item.label}
                {item.badge && item.badge > 0 ? (
                  <span className="min-w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[9px] font-bold leading-none flex items-center justify-center px-1">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                ) : null}
                <InlineShortcut keys={[item.shortcut]} className="ml-0" />
              </span>
            </Link>
          ))}
        </nav>
      </Container>
    </div>
  );
}
