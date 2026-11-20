"use client";

import { ArrowLeft, BookOpen, CircleHelp, PanelLeftClose, PanelLeftOpen, Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { canSeeCashRegistersScreen } from "@/features/cash-registers/utils/can-see-cash-registers-screen";
import type { SidebarAccessContext, StoreEmployeePermissions } from "@/features/employees/types/employee.types";
import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import type { NavBtn } from "@/features/global/types/sidebar-nav.types";
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame";
import { ONBOARDING_IDS } from "@/features/onboarding/constants/onboarding-ids";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/features/shadcn/components/ui/tooltip";
import { cn } from "@/features/shadcn/utils/cn";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import { getSubNavButtons } from "@/features/stores/constants/store-admin-sidebar.constants";
import {
  STORE_SIDEBAR_HOTKEY_LABEL,
  STORE_SIDEBAR_ID,
  STORE_SIDEBAR_ROW_COLLAPSED_CLASSNAME,
  STORE_SIDEBAR_ROW_EXPANDED_CLASSNAME,
  STORE_SIDEBAR_ROW_FADE_CLASSNAME,
  STORE_SIDEBAR_ROW_MIN_WIDTH_CLASSNAME,
  STORE_SIDEBAR_TOGGLE_CLASSNAME,
} from "@/features/stores/constants/store-sidebar.constants";
import { useStoreSidebar } from "@/features/stores/hooks/use-store-sidebar";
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

export function StoreSideNav({ subdomain, storeId, accessContext }: StoreSideNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("store.sidebar");
  const { collapsed, toggleCollapsed } = useStoreSidebar();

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
    cashRegisters: t("cashRegisters"),
    suppliers: t("suppliers"),
    supplierOrders: t("supplierOrders"),
    expiry: t("expiry"),
    expiryReports: t("expiryReports"),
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
        .filter((item: NavBtn, idx: number) => {
          if (idx === 0) return true;
          if (idx === 1) return canSeeSection(accessContext, ["can_manage_branches"]);
          if (idx === 2) return canSeeSection(accessContext, ["can_manage_employees"]);
          // "Cajas" is matched by href, not by index: release flag + owner,
          // can_manage_branches or can_supervise_cash_registers.
          if (item.href === `${storeBase}/operations/cash-registers`) {
            return canSeeCashRegistersScreen(storeId, accessContext);
          }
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
        if (idx === 2) return canSeeSection(accessContext, ["can_manage_stock", "can_approve_batch_adjustments"]);
        if (idx === 3) return canSeeSection(accessContext, ["can_manage_promotions"]);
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

  const toggleLabel = collapsed ? t("expand") : t("collapse");

  const sectionLabel =
    segment === "" || segment === "operations" ? t("operations")
    : segment === "products" ? t("products")
    : segment === "orders" ? t("orders")
    : segment === "history" ? t("history")
    : segment === "analytics" ? t("analytics")
    : segment === "settings" ? t("settings")
    : segment === "guide" || HELP_SEGMENTS.includes(segment) ? t("help")
    : t("navigation");

  // Same sheet as the content column (StorePageBlueprintFrame): the tag/rev bar
  // holds the section name and the toggle. justify-between in that bar lets the
  // tag truncate away while the toggle rides the shrinking edge onto the rail.
  // border-r-0: the content sheet's left border is the shared seam.
  return (
    <aside
      id={STORE_SIDEBAR_ID}
      data-collapsed={collapsed}
      className="hidden lg:flex flex-col h-full z-20"
    >
      <BlueprintFrame
        tag={sectionLabel}
        rev={
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapsed}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            aria-controls={STORE_SIDEBAR_ID}
            aria-keyshortcuts="Control+B Meta+B"
            tooltip={`${toggleLabel} (${STORE_SIDEBAR_HOTKEY_LABEL})`}
            shortcutKey={STORE_SIDEBAR_HOTKEY_LABEL}
            className={STORE_SIDEBAR_TOGGLE_CLASSNAME}
          >
            {collapsed ? <PanelLeftOpen className="size-3.5" /> : <PanelLeftClose className="size-3.5" />}
          </Button>
        }
        fillHeight
        fixedPadding
        className="border-r-0"
      >
        {/* overflow-x-clip: while the column animates, rows keep their min width
            and their labels slide under this edge instead of re-truncating every
            frame. Clipped here, not on the sheet, so its corner marks stay whole. */}
        <div className="flex flex-col overflow-x-clip">
          <div className="flex flex-col">
            <SideNavRow item={backItem} collapsed={collapsed} />
          </div>
          <div className="">
            {sectionItemsWithOnboardingIds.length > 0 && (
              <nav className="flex flex-col">
                {sectionItemsWithOnboardingIds.map((item, i) => (
                  <SideNavRow key={i} item={item} collapsed={collapsed} />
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
              <SideNavRow key={i} item={item} collapsed={collapsed} />
            ))}
          </div>
        </div>
      </BlueprintFrame>
    </aside>
  );
}

function SideNavRow({ item, collapsed }: { item: NavBtn; collapsed: boolean }) {
  // Only the collapsed rail needs the label as a tooltip. The Tooltip stays
  // mounted in both states (just never opens while expanded): wrapping it
  // conditionally would remount the row and skip the label's fade.
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const badgeCount = item.badge ?? 0;
  const hasBadge = badgeCount > 0;

  const content = (
    <Item
      layout="horizontal"
      icon={item.icon}
      label={item.label}
      suffix={
        hasBadge ? (
          <Badge shape="circle" variant="default" className="aspect-auto h-4 w-auto min-w-4 px-1 text-[10px]">
            {badgeCount > 99 ? "99+" : badgeCount}
          </Badge>
        ) : undefined
      }
      // The count pill is clipped away on the rail: show a dot on the icon instead.
      showStatusDot={collapsed && hasBadge}
      statusDotColor="error"
      onClick={item.onClick}
      interactive
      rounded="none"
      padding="sm"
      size="sm"
      iconVariant={item.active ? "primary" : "ghost"}
      variant={item.active ? "primary" : "ghost"}
      hover="primary"
      shortcutKey={collapsed ? undefined : item.shortcut?.[0]}
      className={cn(
        "w-full px-4",
        STORE_SIDEBAR_ROW_MIN_WIDTH_CLASSNAME,
        STORE_SIDEBAR_ROW_FADE_CLASSNAME,
        collapsed ? STORE_SIDEBAR_ROW_COLLAPSED_CLASSNAME : STORE_SIDEBAR_ROW_EXPANDED_CLASSNAME,
        item.active ? "bg-primary/20 text-primary" : "bg-transparent text-muted-foreground",
      )}
    />
  );

  return (
    <Tooltip open={collapsed && tooltipOpen} onOpenChange={setTooltipOpen}>
      <TooltipTrigger asChild>
        {item.href ? (
          <Link id={item.id} href={item.href}>{content}</Link>
        ) : (
          content
        )}
      </TooltipTrigger>
      <TooltipContent side="right">
        <p>{item.label}</p>
      </TooltipContent>
    </Tooltip>
  );
}
