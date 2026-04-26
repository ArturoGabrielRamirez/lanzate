import {
  GearsIcon,
  Home01Icon,
  Package01Icon,
  Settings01Icon,
  ShoppingCart01Icon,
} from "@hugeicons/core-free-icons";

import type { BottomNavConfig } from "@/features/global/types/bottom-nav.types";
import { OperationsActionsPanel } from "@/features/stores/components/bottom-nav/operations-actions-panel";
import { ProductsActionsPanel } from "@/features/stores/components/bottom-nav/products-actions-panel";
import { SettingsActionsPanel } from "@/features/stores/components/bottom-nav/settings-actions-panel";
import type { BuildStoreNavConfigOptions } from "@/features/stores/types";

export const BOTTOM_NAV_PANEL_SHARED_HOVER =
  "group transition-all duration-75 px-3 py-2 text-[15px] text-muted-foreground w-full text-left rounded-[12px] hover:bg-muted/80 hover:text-foreground flex items-center gap-3";

export const BOTTOM_NAV_PANEL_ACTIVE = "bg-muted/80 text-foreground";

export function buildStoreNavConfig(
  storeBase: string,
  segment: string,
  options: BuildStoreNavConfigOptions
): BottomNavConfig {
  const { labels } = options;

  return {
    primaryItems: [
      {
        id: "store-overview",
        icon: Home01Icon,
        label: labels.general,
        href: storeBase,
        active: segment === "",
      },
      {
        id: "store-products",
        icon: Package01Icon,
        label: labels.products,
        active: segment === "products",
        panel: {
          key: "products-actions",
          content: <ProductsActionsPanel storeBase={storeBase} labels={labels} />,
        },
      },
      {
        id: "store-orders",
        icon: ShoppingCart01Icon,
        label: labels.orders,
        href: `${storeBase}/orders`,
        active: segment === "orders",
      },
      {
        id: "store-operations",
        icon: GearsIcon,
        label: labels.operations,
        active: segment === "operations",
        panel: {
          key: "operations-actions",
          content: <OperationsActionsPanel storeBase={storeBase} labels={labels} />,
        },
      },
      {
        id: "store-settings",
        icon: Settings01Icon,
        label: labels.settings,
        active: segment === "settings" || segment === "history",
        panel: {
          key: "settings-actions",
          content: <SettingsActionsPanel storeBase={storeBase} labels={labels} />,
        },
      },
    ],
  };
}
