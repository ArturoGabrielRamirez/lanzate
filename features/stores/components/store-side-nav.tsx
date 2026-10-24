"use client";

import { ArrowLeft, BookOpen, CircleHelp, Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";

import type { SidebarAccessContext, StoreEmployeePermissions } from "@/features/employees/types/employee.types";
import { Item } from "@/features/global/components/item/item";
import type { NavBtn } from "@/features/global/types/sidebar-nav.types";
import { ONBOARDING_IDS } from "@/features/onboarding/constants/onboarding-ids";
import { cn } from "@/features/shadcn/utils/cn";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import { getSubNavButtons } from "@/features/stores/constants/store-admin-sidebar.constants";
import type { StoreSideNavProps } from "@/features/stores/types/components";
import { Link, usePathname, useRouter } from "@/i18n/navigation";

/**
 * Owners always have access. Employees must have at least one of the given permissions.
 * When no accessContext is provided (e.g. during initial load), defaults to showing everything.
 */
function canSeeSection(
  accessContext: SidebarAccessContext | undefined,
  permissions: (keyof StoreEmployeePermissions)[],
): boolean {
  if (!accessContext || accessContext.isOwner) return true;
  return permissions.some((p) => accessContext.permissions[p]);
}

const HELP_SEGMENTS = ["support", "docs", "feedback"];

export function StoreSideNav({ subdomain, accessContext }: StoreSideNavProps) {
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
    home: t("home"),
    all: t("all"),
    categories: t("categories"),
    branches: t("branches"),
    employees: t("employees"),
    suppliers: t("suppliers"),
    supplierOrders: t("supplierOrders"),
    expiry: t("expiry"),
    promotions: t("promotions"),
    general: t("general"),
    payments: t("payments"),
    mpAccount: t("mpAccount"),
    pos: t("pos"),
    alerts: t("alerts"),
    appearance: t("appearance"),
    legal: t("legal"),
    danger: t("danger"),
  };

  const allSectionItems = getSubNavButtons(storeBase, segment, subsegment, subNavLabels, subsubsegment);

  const isEmployee = accessContext && !accessContext.isOwner;

  // Home (segment='') and operations share the same sub-nav so the sidebar stays consistent.
  // Employees: Inicio → store root (their home); active when at segment=''.
  // Owners: Inicio → /operations (their dashboard); active when at home or at /operations root.
  const opsSourceItems = segment === 'operations'
    ? allSectionItems
    : getSubNavButtons(storeBase, 'operations', '', subNavLabels);

  const sectionItems = segment === 'operations' || segment === ''
    ? opsSourceItems
        .filter((_: NavBtn, idx: number) => {
          if (idx === 0) return true;
          if (idx === 1) return canSeeSection(accessContext, ["can_manage_branches"]);
          if (idx === 2) return canSeeSection(accessContext, ["can_manage_employees"]);
          return true;
        })
        .map((item: NavBtn, mapIdx: number) => {
          if (mapIdx !== 0) return item;
          if (isEmployee) {
            return { ...item, href: storeBase, active: segment === '' };
          }
          return { ...item, active: segment === '' || (segment === 'operations' && subsegment === '') };
        })
    : segment === "products"
    ? allSectionItems.filter((_: NavBtn, idx: number) => {
        if (idx === 1) return canSeeSection(accessContext, ["can_manage_stock"]);
        if (idx === 2) return canSeeSection(accessContext, ["can_manage_promotions"]);
        return true;
      })
    // Settings sub-nav: Danger Zone (delete store) is owner-only — deleting a
    // store is never granted via employee permissions, so don't even link to it.
    : segment === "settings"
    ? allSectionItems.filter((_: NavBtn, idx: number) => {
        if (idx === 6) return !accessContext || accessContext.isOwner;
        return true;
      })
    : allSectionItems;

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

  const canAccessSettings = canSeeSection(accessContext, ["can_manage_store"]);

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

  return (
    <aside className="hidden lg:flex flex-col h-full border-l bg-muted z-20 shadow dark:shadow-2xl">
      <div className="flex flex-col">
        <SideNavRow item={backItem} />
      </div>
      <div className="">
        {sectionItemsWithOnboardingIds.length > 0 && (
          <nav className="flex flex-col">
            {sectionItemsWithOnboardingIds.map((item, i) => (
              <SideNavRow key={i} item={item} />
            ))}
          </nav>
        )}
      </div>
      <div
        className={cn(
          "flex flex-col gap-1",
          sectionItems.length > 0 && "border-t border-border pt-3",
        )}
      >
        {footerItems.map((item, i) => (
          <SideNavRow key={i} item={item} />
        ))}
      </div>
    </aside>
  );
}

function SideNavRow({ item }: { item: NavBtn }) {
  const content = (
    <Item
      layout="horizontal"
      icon={item.icon}
      label={item.label}
      suffix={
        item.badge && item.badge > 0 ? (
          <span className="min-w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[9px] font-bold leading-none flex items-center justify-center px-1">
            {item.badge > 99 ? "99+" : item.badge}
          </span>
        ) : undefined
      }
      onClick={item.onClick}
      interactive
      rounded="none"
      padding="sm"
      size="sm"
      iconVariant={item.active ? "primary" : "ghost"}
      variant={item.active ? "primary" : "ghost"}
      hover="primary"
      shortcutKey={item.shortcut?.[0]}
      className={item.active ? "w-full bg-primary/20 text-primary" : "w-full bg-transparent text-muted-foreground"}
    />
  );

  if (item.href) {
    return <Link id={item.id} href={item.href}>{content}</Link>;
  }

  return content;
}
