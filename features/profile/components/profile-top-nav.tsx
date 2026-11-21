"use client";

import { useTranslations } from "next-intl";

import { SectionTopNav } from "@/features/global/components/section-top-nav/section-top-nav";
import { SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME } from "@/features/global/constants/section-layout.constants";
import type { SectionTopNavItem } from "@/features/global/types/section-top-nav.types";
import { PROFILE_LEADING_SLASH_REGEX } from "@/features/profile/constants";
import { usePathname } from "@/i18n/navigation";

export function ProfileTopNav() {
  const pathname = usePathname();
  const t = useTranslations("profile.sidebar");

  const profileBase = pathname.split("/profile")[0] + "/profile";
  const afterBase = pathname.split("/profile")[1] ?? "";
  const segment = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, "").split("/")[0] ?? "";

  const items: SectionTopNavItem[] = [
    { key: "profile", label: t("myProfile"), href: profileBase, active: segment === "" || segment === "account" || segment === "password" || segment === "email" || segment === "danger", shortcut: "1" },
    { key: "billing", label: t("myPlan"), href: `${profileBase}/billing`, active: segment === "billing", shortcut: "2" },
    { key: "my-orders", label: t("myOrders"), href: `${profileBase}/my-orders`, active: segment === "my-orders", shortcut: "3" },
    { key: "settings", label: t("settings"), href: `${profileBase}/settings`, active: segment === "settings", shortcut: "4" },
  ];

  // The profile sidebar has no collapse (fixed expanded width) and isn't a
  // BlueprintFrame sheet yet, so only the content sheet's corner marks are redrawn.
  return <SectionTopNav items={items} sidebarWidthClassName={SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME} sidebarMarks={false} />;
}
