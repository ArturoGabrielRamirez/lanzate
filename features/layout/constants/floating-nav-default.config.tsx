import {
  Home01Icon,
  SaleTag01Icon,
  Store01Icon,
  UserEdit01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Package, Settings2, ShoppingBag, User } from "lucide-react";

import { AUTH_DASHBOARD_ROUTE, AUTH_PROFILE_ROUTE } from "@/features/auth/constants";
import { DASHBOARD_STORES_ROUTE } from "@/features/dashboard/constants";
import type { FloatingNavConfig, FloatingNavLink } from "@/features/global/types/floating-nav.types";
import type { NavBtn } from "@/features/global/types/sidebar-nav.types";
import { LAYOUT_NEW_SALE_ROUTE } from "@/features/layout/constants/routes";
import type { DefaultFloatingNavLabels } from "@/features/layout/types";
import { getProfileSubNavButtons } from "@/features/profile/constants/profile-side-nav.constants";


/** Profile path segments that belong to the "Mi perfil" section (same grouping as the side nav). */
const MY_PROFILE_SEGMENTS = ["", "account", "password", "email", "danger"];

function toLinks(items: NavBtn[], isCurrentSection: boolean): FloatingNavLink[] {
  return items.map((item) => ({
    label: item.label,
    icon: item.icon,
    href: item.href,
    disabled: item.disabled,
    active: isCurrentSection && item.active === true,
  }));
}

/**
 * The toolbar outside a store (dashboard, stores list, profile, everything
 * else): Inicio · Tiendas · Venta (always highlighted, the POS) · Perfil.
 *
 * Perfil opens the profile's sections, each with the same links as its side
 * nav. `pathname` is the locale-less path (`usePathname` from i18n).
 */
export function buildDefaultFloatingNavConfig(pathname: string, labels: DefaultFloatingNavLabels): FloatingNavConfig {
  const isProfile = pathname === AUTH_PROFILE_ROUTE || pathname.startsWith(`${AUTH_PROFILE_ROUTE}/`);
  const afterProfile = isProfile ? pathname.slice(AUTH_PROFILE_ROUTE.length).replace(/^\//, "") : null;
  const [segment = "", subsegment = ""] = afterProfile?.split("/") ?? [];

  const isMyProfile = isProfile && MY_PROFILE_SEGMENTS.includes(segment);
  const isBilling = isProfile && segment === "billing";
  const isSettings = isProfile && segment === "settings";
  const isMyOrders = isProfile && segment === "my-orders";

  // Built for the person's current segment when it's that section, so its active link is right.
  const sectionLinks = (sectionSegment: string, isCurrent: boolean) =>
    toLinks(
      getProfileSubNavButtons(AUTH_PROFILE_ROUTE, isCurrent ? segment : sectionSegment, subsegment, labels.profileSubNav),
      isCurrent,
    );

  return {
    options: [
      {
        kind: "link",
        id: "dashboard",
        label: labels.home,
        icon: <HugeiconsIcon icon={Home01Icon} />,
        href: AUTH_DASHBOARD_ROUTE,
        active: pathname === AUTH_DASHBOARD_ROUTE,
      },
      {
        kind: "link",
        id: "stores",
        label: labels.stores,
        icon: <HugeiconsIcon icon={Store01Icon} />,
        href: DASHBOARD_STORES_ROUTE,
        active: pathname === DASHBOARD_STORES_ROUTE,
      },
      {
        kind: "link",
        id: "new-sale",
        label: labels.newSale,
        icon: <HugeiconsIcon icon={SaleTag01Icon} />,
        href: LAYOUT_NEW_SALE_ROUTE,
        highlight: true,
      },
      {
        kind: "menu",
        id: "profile",
        label: labels.profile,
        icon: <HugeiconsIcon icon={UserEdit01Icon} />,
        active: isProfile,
        entries: [
          {
            kind: "submenu",
            label: labels.profileSubNav.myProfile,
            icon: <User />,
            active: isMyProfile,
            items: sectionLinks("", isMyProfile),
          },
          {
            kind: "submenu",
            label: labels.profileSubNav.myPlan,
            icon: <Package />,
            active: isBilling,
            items: sectionLinks("billing", isBilling),
          },
          {
            kind: "link",
            label: labels.myOrders,
            icon: <ShoppingBag />,
            href: `${AUTH_PROFILE_ROUTE}/my-orders`,
            active: isMyOrders,
          },
          {
            kind: "submenu",
            label: labels.settings,
            icon: <Settings2 />,
            active: isSettings,
            items: sectionLinks("settings", isSettings),
          },
        ],
      },
    ],
  };
}
