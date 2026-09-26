"use client";

import { useTranslations } from "next-intl";

import { Container } from "@/features/global/components/container";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { PROFILE_LEADING_SLASH_REGEX } from "@/features/profile/constants";
import { cn } from "@/features/shadcn/utils/cn";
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

export function ProfileTopNav() {
  const pathname = usePathname();
  const t = useTranslations("profile.sidebar");

  const profileBase = pathname.split("/profile")[0] + "/profile";
  const afterBase = pathname.split("/profile")[1] ?? "";
  const segment = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, "").split("/")[0] ?? "";

  const items: TopNavItem[] = [
    { key: "profile", label: t("myProfile"), href: profileBase, active: segment === "", shortcut: "1" },
    { key: "billing", label: t("billing"), href: `${profileBase}/billing`, active: segment === "billing", shortcut: "2" },
    { key: "security", label: t("security"), href: `${profileBase}/security`, active: segment === "security", shortcut: "3" },
    { key: "notifications", label: t("notifications"), href: `${profileBase}/notifications`, active: segment === "notifications", shortcut: "4" },
    { key: "danger", label: t("dangerZone"), href: `${profileBase}/danger`, active: segment === "danger", shortcut: "5" },
    { key: "settings", label: t("settings"), href: `${profileBase}/settings`, active: segment === "settings", shortcut: "6" },
    { key: "my-orders", label: t("myOrders"), href: `${profileBase}/my-orders`, active: segment === "my-orders", shortcut: "7" },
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
                <InlineShortcut keys={[item.shortcut]} className="ml-0" />
              </span>
            </Link>
          ))}
        </nav>
      </Container>
    </div>
  );
}
