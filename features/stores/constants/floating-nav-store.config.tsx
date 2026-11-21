import {
  Analytics01Icon,
  Clock01Icon,
  Home01Icon,
  Package01Icon,
  SaleTag01Icon,
  Settings01Icon,
  ShoppingCart01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { History } from "lucide-react";


import type { SidebarAccessContext } from "@/features/employees/types/employee.types";
import type { FloatingNavConfig, FloatingNavOption } from "@/features/global/types/floating-nav.types";
import type { NavBtn } from "@/features/global/types/sidebar-nav.types";
import { LAYOUT_NEW_SALE_ROUTE } from "@/features/layout/constants/routes";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import type { StoreFloatingNavLabels } from "@/features/stores/types/sidebar.types";
import {
  canSeeStoreSection,
  getStoreSectionForSegment,
  getStoreSectionNavItems,
  type StoreSection,
} from "@/features/stores/utils/store-section-nav";

import type { ReactNode } from "react";


interface BuildStoreFloatingNavConfigParams {
  /** Locale-less store base, e.g. `/stores/my-shop`. */
  storeBase: string;
  segment: string;
  subsegment: string;
  subsubsegment: string;
  labels: StoreFloatingNavLabels;
  storeId: string | undefined;
  accessContext: SidebarAccessContext | undefined;
}

interface SectionSpec {
  section: StoreSection;
  label: string;
  icon: ReactNode;
  /** Where the option goes when the section has fewer than two links. */
  href: string;
}

/**
 * The toolbar inside a store: Mi tienda · Productos · Pedidos · Venta ·
 * Analíticas · Configuración (Navi is appended by the toolbar).
 *
 * Each section shows only when the person can see it (same rules as the
 * desktop tabs). A section with two or more side-nav links opens them in a
 * panel; one with fewer goes straight to its page. Venta (the POS, always
 * highlighted) sits in the middle of whatever is visible.
 *
 * Historial isn't an option of its own: it's the first link of the
 * Configuración panel. Someone who can see the history but not the settings
 * gets it back as an option, so they never lose it.
 */
export function buildStoreFloatingNavConfig({
  storeBase,
  segment,
  subsegment,
  subsubsegment,
  labels,
  storeId,
  accessContext,
}: BuildStoreFloatingNavConfigParams): FloatingNavConfig {
  const currentSection = getStoreSectionForSegment(segment);
  const canSeeSettings = canSeeStoreSection(accessContext, "settings");
  const historyInSettings = canSeeSettings && canSeeStoreSection(accessContext, "history");

  const specs: SectionSpec[] = [
    { section: "operations", label: labels.myStore, icon: <HugeiconsIcon icon={Home01Icon} />, href: storeBase },
    { section: "products", label: labels.products, icon: <HugeiconsIcon icon={Package01Icon} />, href: `${storeBase}/products` },
    { section: "orders", label: labels.orders, icon: <HugeiconsIcon icon={ShoppingCart01Icon} />, href: `${storeBase}/orders` },
    { section: "history", label: labels.history, icon: <HugeiconsIcon icon={Clock01Icon} />, href: `${storeBase}/history` },
    { section: "analytics", label: labels.analytics, icon: <HugeiconsIcon icon={Analytics01Icon} />, href: `${storeBase}/analytics` },
    {
      section: "settings",
      label: labels.settings,
      icon: <HugeiconsIcon icon={Settings01Icon} />,
      href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,
    },
  ];

  const sectionOptions: FloatingNavOption[] = specs
    .filter(({ section }) => canSeeStoreSection(accessContext, section) && !(section === "history" && historyInSettings))
    .map(({ section, label, icon, href }) => {
      const id = `store-${section}`;
      const holdsHistory = section === "settings" && historyInSettings;
      const active = currentSection === section || (holdsHistory && currentSection === "history");
      const sectionLinks = getStoreSectionNavItems({
        storeBase,
        section,
        segment,
        subsegment,
        subsubsegment,
        labels: labels.subNav,
        storeId,
        accessContext,
      });
      const links: NavBtn[] = holdsHistory
        ? [
            {
              label: labels.history,
              icon: <History className="size-4.5" />,
              href: `${storeBase}/history`,
              active: currentSection === "history",
            },
            ...sectionLinks,
          ]
        : sectionLinks;

      if (links.length < 2) {
        return { kind: "link", id, label, icon, href: links[0]?.href ?? href, active };
      }

      return {
        kind: "menu",
        id,
        label,
        icon,
        active,
        entries: links.map((link) => ({
          kind: "link",
          label: link.label,
          icon: link.icon,
          href: link.href,
          disabled: link.disabled,
          active: link.active === true,
        })),
      };
    });

  const newSale: FloatingNavOption = {
    kind: "link",
    id: "new-sale",
    label: labels.newSale,
    icon: <HugeiconsIcon icon={SaleTag01Icon} />,
    href: LAYOUT_NEW_SALE_ROUTE,
    highlight: true,
  };

  const middle = Math.ceil(sectionOptions.length / 2);
  return {
    options: [...sectionOptions.slice(0, middle), newSale, ...sectionOptions.slice(middle)],
  };
}
