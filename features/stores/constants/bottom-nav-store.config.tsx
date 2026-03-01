import {
  Archive01Icon,
  Edit01Icon,
  GearsIcon,
  Home01Icon,
  MoreHorizontalIcon,
  Package01Icon,
  PackageAdd01Icon,
  ShoppingCart01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import type { BottomNavConfig } from "@/features/global/types/bottom-nav.types";
import { cn } from "@/features/shadcn/utils/cn";
import { BOTTOM_NAV_PANEL_SHARED_HOVER } from "@/features/stores/constants/bottom-nav-store.constants";
import type { ProductsActionsPanelProps } from "@/features/stores/types";

function ProductsActionsPanel({ storeBase }: ProductsActionsPanelProps) {
  return (
    <div className="space-y-0.5 min-w-[220px] p-[6px] py-0.5">
      <a href={`${storeBase}/products/new`} className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER)}>
        <HugeiconsIcon
          icon={PackageAdd01Icon}
          size={18}
          className="text-muted-foreground group-hover:text-foreground transition-all duration-75"
        />
        <span>Crear producto</span>
      </a>
      <a href={`${storeBase}/products/inventory`} className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER)}>
        <HugeiconsIcon
          icon={Archive01Icon}
          size={18}
          className="text-muted-foreground group-hover:text-foreground transition-all duration-75"
        />
        <span>Actualizar stock</span>
      </a>
      <a href={`${storeBase}/products/categories`} className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER)}>
        <HugeiconsIcon
          icon={Edit01Icon}
          size={18}
          className="text-muted-foreground group-hover:text-foreground transition-all duration-75"
        />
        <span>Gestionar categorías</span>
      </a>
    </div>
  );
}

export function buildStoreNavConfig(
  storeBase: string,
  segment: string
): BottomNavConfig {
  const morePanel =
    segment === "products"
      ? {
          key: "products-actions",
          content: <ProductsActionsPanel storeBase={storeBase} />,
        }
      : undefined;

  return {
    primaryItems: [
      {
        id: "store-overview",
        icon: Home01Icon,
        label: "Overview",
        href: storeBase,
        active: segment === "",
      },
      {
        id: "store-products",
        icon: Package01Icon,
        label: "Productos",
        href: `${storeBase}/products`,
        active: segment === "products",
      },
      {
        id: "store-orders",
        icon: ShoppingCart01Icon,
        label: "Órdenes",
        href: `${storeBase}/orders`,
        active: segment === "orders",
      },
      {
        id: "store-operations",
        icon: GearsIcon,
        label: "Operaciones",
        href: `${storeBase}/operations`,
        active: segment === "operations",
      },
      ...(morePanel
        ? [
            {
              id: "store-more",
              icon: MoreHorizontalIcon,
              label: "Más",
              panel: morePanel,
            },
          ]
        : []),
    ],
  };
}
