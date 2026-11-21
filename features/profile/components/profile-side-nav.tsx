"use client";

import { ArrowLeft, BookOpen, Star } from "lucide-react";
import { useTranslations } from "next-intl";

import { SectionSideNav } from "@/features/global/components/section-side-nav/section-side-nav";
import type { NavBtn } from "@/features/global/types/sidebar-nav.types";
import { PROFILE_ACCOUNT_SEGMENTS, PROFILE_LEADING_SLASH_REGEX } from "@/features/profile/constants";
import { getProfileSubNavButtons } from "@/features/profile/constants/profile-side-nav.constants";
import { usePathname, useRouter } from "@/i18n/navigation";

export function ProfileSideNav() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("profile.sidebar");

  const profileBase = pathname.split("/profile")[0] + "/profile";
  const afterBase = pathname.split("/profile")[1] ?? "";
  const segments = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, "").split("/");
  const segment = segments[0] ?? "";
  const subsegment = segments[1] ?? "";

  const subNavLabels = {
    myProfile: t("myProfile"),
    myAccount: t("myAccount"),
    myPlan: t("myPlan"),
    paymentHistory: t("paymentHistory"),
    password: t("password"),
    email: t("email"),
    appearance: t("appearance"),
    theme: t("theme"),
    timezone: t("timezone"),
    language: t("language"),
    notifications: t("notifications"),
    dangerZone: t("dangerZone"),
  };

  const sectionItems = getProfileSubNavButtons(profileBase, segment, subsegment, subNavLabels);

  const backItem: NavBtn = {
    icon: <ArrowLeft className="size-4.5" />,
    label: t("back"),
    onClick: () => router.back(),
  };

  const footerItems: NavBtn[] = [
    {
      icon: <BookOpen className="size-4.5" />,
      label: t("docs"),
      href: `${profileBase}/docs`,
      active: segment === "docs",
      shortcut: ["R"],
    },
    { icon: <Star className="size-4.5" />, label: t("feedback"), disabled: true },
  ];

  const sectionLabel =
    segment === "" || PROFILE_ACCOUNT_SEGMENTS.includes(segment) ? t("myProfile")
    : segment === "billing" ? t("myPlan")
    : segment === "my-orders" ? t("myOrders")
    : segment === "settings" ? t("settings")
    : segment === "docs" ? t("help")
    : t("navigation");

  return (
    <SectionSideNav
      sectionLabel={sectionLabel}
      backItem={backItem}
      sectionItems={sectionItems}
      footerItems={footerItems}
      toggleLabels={{ expand: t("expand"), collapse: t("collapse") }}
    />
  );
}
