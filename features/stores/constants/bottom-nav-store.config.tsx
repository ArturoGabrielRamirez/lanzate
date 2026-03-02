import {
  ArrowLeft01Icon,
  Building01Icon,
  ContainerTruck01Icon,
  Edit01Icon,
  GearsIcon,
  Home01Icon,
  Package01Icon,
  PackageAdd01Icon,
  ShoppingCart01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import type { BottomNavConfig } from "@/features/global/types/bottom-nav.types";
import { CreateProductForm } from "@/features/products/components/create-form/create-product-form";
import { cn } from "@/features/shadcn/utils/cn";
import { BOTTOM_NAV_PANEL_SHARED_HOVER } from "@/features/stores/constants/bottom-nav-store.constants";
import type { ProductsActionsPanelProps } from "@/features/stores/types";
import { Link } from "@/i18n/navigation";

function ProductsActionsPanel({ storeBase, storeId }: ProductsActionsPanelProps) {
  const { setActivePanel } = useBottomNav();

  return (
    <div className="space-y-0.5 min-w-55 p-1.5 py-0.5">
      {storeId && (
        <CreateProductForm
          storeId={storeId}
          trigger={
            <button
              className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER)}
              onClick={() => setActivePanel(null)}
            >
              <HugeiconsIcon
                icon={PackageAdd01Icon}
                size={18}
                className="text-muted-foreground group-hover:text-foreground transition-all duration-75"
              />
              <span>Crear producto</span>
            </button>
          }
        />
      )}
      <Link href={`${storeBase}/products/categories`} className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER)}>
        <HugeiconsIcon
          icon={Edit01Icon}
          size={18}
          className="text-muted-foreground group-hover:text-foreground transition-all duration-75"
        />
        <span>Categorías</span>
      </Link>
    </div>
  );
}

function OperationsActionsPanel({ storeBase }: { storeBase: string }) {
  return (
    <div className="space-y-0.5 min-w-55 p-1.5 py-0.5">
      <Link href={`${storeBase}/operations/branches`} className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER)}>
        <HugeiconsIcon
          icon={Building01Icon}
          size={18}
          className="text-muted-foreground group-hover:text-foreground transition-all duration-75"
        />
        <span>Sucursales</span>
      </Link>
      <Link href={`${storeBase}/operations/employees`} className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER)}>
        <HugeiconsIcon
          icon={UserGroupIcon}
          size={18}
          className="text-muted-foreground group-hover:text-foreground transition-all duration-75"
        />
        <span>Empleados</span>
      </Link>
      <Link href={`${storeBase}/operations/suppliers`} className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER)}>
        <HugeiconsIcon
          icon={ContainerTruck01Icon}
          size={18}
          className="text-muted-foreground group-hover:text-foreground transition-all duration-75"
        />
        <span>Proveedores</span>
      </Link>
    </div>
  );
}

interface BuildStoreNavConfigOptions {
  storeId?: string;
  goBack?: () => void;
}

export function buildStoreNavConfig(
  storeBase: string,
  segment: string,
  options: BuildStoreNavConfigOptions = {}
): BottomNavConfig {
  const { storeId, goBack } = options;

  const productsItem =
    segment === "products"
      ? {
          id: "store-products",
          icon: Package01Icon,
          label: "Productos",
          active: true,
          panel: {
            key: "products-actions",
            content: <ProductsActionsPanel storeBase={storeBase} storeId={storeId} />,
          },
        }
      : {
          id: "store-products",
          icon: Package01Icon,
          label: "Productos",
          href: `${storeBase}/products`,
          active: false,
        };

  const operationsItem =
    segment === "operations"
      ? {
          id: "store-operations",
          icon: GearsIcon,
          label: "Operaciones",
          active: true,
          panel: {
            key: "operations-actions",
            content: <OperationsActionsPanel storeBase={storeBase} />,
          },
        }
      : {
          id: "store-operations",
          icon: GearsIcon,
          label: "Operaciones",
          href: `${storeBase}/operations`,
          active: false,
        };

  return {
    primaryItems: [
      ...(goBack
        ? [
            {
              id: "store-back",
              icon: ArrowLeft01Icon,
              label: "Atrás",
              onClick: goBack,
            },
          ]
        : []),
      {
        id: "store-overview",
        icon: Home01Icon,
        label: "General",
        href: storeBase,
        active: segment === "",
      },
      productsItem,
      {
        id: "store-orders",
        icon: ShoppingCart01Icon,
        label: "Órdenes",
        href: `${storeBase}/orders`,
        active: segment === "orders",
      },
      operationsItem,
    ],
  };
}
