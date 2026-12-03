"use client";

import { ArrowLeft, BookOpen, CircleHelp, Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { SectionSideNav } from "@/features/global/components/section-side-nav/section-side-nav";
import type { NavBtn } from "@/features/global/types/sidebar-nav.types";
import { ONBOARDING_IDS } from "@/features/onboarding/constants/onboarding-ids";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import type { StoreSideNavProps } from "@/features/stores/types/components";
import { canSeeStorePermission, getStoreSectionForSegment, getStoreSectionNavItems } from "@/features/stores/utils/store-section-nav";
import { usePathname, useRouter } from "@/i18n/navigation";

const HELP_SEGMENTS = ["support", "docs", "feedback"];

export function StoreSideNav({ subdomain, storeId, accessContext }: StoreSideNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("store.sidebar");

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segments = afterBase.replace(/^\//, "").split("/");
  const segment = segments[0] ?? "";
  const subsegment = segments[1] ?? "";
  const subsubsegment = segments[2] ?? "";

  const subNavLabels = {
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
  };

  // Home (segment='') and operations share the same sub-nav so the sidebar stays consistent.
  // The permission filters live in getStoreSectionNavItems, shared with the mobile toolbar.
  const section = getStoreSectionForSegment(segment);
  const sectionItems = section
    ? getStoreSectionNavItems({ storeBase, section, segment, subsegment, subsubsegment, labels: subNavLabels, storeId, accessContext })
    : [];

  // Tag the onboarding tour's targets by exact href match — only ever
  // matches on the operations segment, where these two hrefs are unique.
  const sectionItemsWithOnboardingIds = sectionItems.map((item) => {
    if (item.href === `${storeBase}/operations/branches`) {
      return { ...item, id: ONBOARDING_IDS.operationsBranchesLink };
    }
    if (item.href === `${storeBase}/operations/employees`) {
      return { ...item, id: ONBOARDING_IDS.operationsEmployeesLink };
    }
    return item;
  });

  const backItem: NavBtn = {
    icon: <ArrowLeft className="size-4.5" />,
    label: t("back"),
    onClick: () => router.back(),
  };

  const canAccessSettings = canSeeStorePermission(accessContext, ["can_manage_store"]);

  const footerItems: NavBtn[] = [
    {
      icon: <BookOpen className="size-4.5" />,
      label: t("guide"),
      href: `${storeBase}/guide`,
      active: segment === "guide",
      shortcut: ["G"],
    },
    {
      icon: <CircleHelp className="size-4.5" />,
      label: t("help"),
      href: `${storeBase}/support`,
      active: HELP_SEGMENTS.includes(segment),
      shortcut: ["R"],
    },
    ...(segment !== "settings" && canAccessSettings
      ? [
          {
            icon: <Settings2 className="size-4.5" />,
            label: t("settings"),
            href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,
            shortcut: ["J"],
          },
        ]
      : []),
  ];

  const sectionLabel =
    segment === "" || segment === "operations" ? t("operations")
    : segment === "products" ? t("products")
    : segment === "orders" ? t("orders")
    : segment === "history" ? t("history")
    : segment === "analytics" ? t("analytics")
    : segment === "settings" ? t("settings")
    : segment === "guide" || HELP_SEGMENTS.includes(segment) ? t("help")
    : t("navigation");

  return (
    <SectionSideNav
      sectionLabel={sectionLabel}
      backItem={backItem}
      sectionItems={sectionItemsWithOnboardingIds}
      footerItems={footerItems}
      toggleLabels={{ expand: t("expand"), collapse: t("collapse") }}
    />
  );
}
