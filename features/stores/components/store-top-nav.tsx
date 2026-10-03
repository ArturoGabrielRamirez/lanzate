"use client";

import { useTranslations } from "next-intl";

import { Container } from "@/features/global/components/container";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { cn } from "@/features/shadcn/utils/cn";
import { StoreNotifierButton } from "@/features/stores/components/store-notifier-button";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import type { StoreTopNavProps } from "@/features/stores/types/components";
import { Link, usePathname } from "@/i18n/navigation";

interface TopNavItem {
  key: string;
  label: string;
  href: string;
  active: boolean;
  shortcut: string;
}

const TAB_CLASS = "shrink-0 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-medium transition-colors";
const TAB_ACTIVE_CLASS = "border-primary text-foreground text-primary";
const TAB_INACTIVE_CLASS = "border-transparent text-muted-foreground hover:text-foreground";

export function StoreTopNav({ subdomain, notificationsData }: StoreTopNavProps) {
  const pathname = usePathname();
  const t = useTranslations("store.sidebar");

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segment = afterBase.replace(/^\//, "").split("/")[0] ?? "";

  const items: TopNavItem[] = [
    {
      key: "operations",
      label: t("myStore"),
      href: `${storeBase}/operations`,
      active: segment === "operations",
      shortcut: "1",
    },
    {
      key: "products",
      label: t("products"),
      href: `${storeBase}/products`,
      active: segment === "products",
      shortcut: "2",
    },
    { key: "orders", label: t("orders"), href: `${storeBase}/orders`, active: segment === "orders", shortcut: "3" },
    { key: "promotions", label: t("promotions"), href: `${storeBase}/promotions`, active: segment === "promotions", shortcut: "4" },
    { key: "history", label: t("history"), href: `${storeBase}/history`, active: segment === "history", shortcut: "5" },
    { key: "analytics", label: t("analytics"), href: `${storeBase}/analytics`, active: segment === "analytics", shortcut: "6" },
    {
      key: "settings",
      label: t("settings"),
      href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,
      active: segment === "settings",
      shortcut: "7",
    },
  ];

  return (
    <div className="hidden lg:block border-b bg-card dark:bg-sidebar-primary-foreground shadow-md dark:shadow-2xl">
      <Container innerClassName="flex items-center">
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
