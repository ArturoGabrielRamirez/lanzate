"use client";

import {
  Building01Icon,
  CashierIcon,
  ContainerTruck01Icon,
  Home01Icon,
  Invoice01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePathname } from "next/navigation";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { cn } from "@/features/shadcn/utils/cn";
import {
  BOTTOM_NAV_PANEL_ACTIVE,
  BOTTOM_NAV_PANEL_SHARED_HOVER,
} from "@/features/stores/constants/bottom-nav-store.constants";
import type { OperationsActionsPanelProps } from "@/features/stores/types";
import { Link } from "@/i18n/navigation";

export function OperationsActionsPanel({ storeBase, labels, showCashRegisters = false }: OperationsActionsPanelProps) {
  const pathname = usePathname();
  const { setActivePanel } = useBottomNav();
  const onHome = pathname === `${storeBase}/operations`;
  const onBranches = pathname.includes(`${storeBase}/operations/branches`);
  const onCashRegisters = pathname.includes(`${storeBase}/operations/cash-registers`);
  const onSuppliers = pathname.includes(`${storeBase}/operations/suppliers`);
  const onPurchaseOrders = pathname.includes(`${storeBase}/operations/purchase-orders`);

  return (
    <div className="space-y-0.5 p-1.5 py-0.5">
      <Link
        href={`${storeBase}/operations`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onHome && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={Home01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onHome ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.home}</span>
      </Link>
      <Link
        href={`${storeBase}/operations/branches`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onBranches && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={Building01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onBranches ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.branches}</span>
      </Link>
      {showCashRegisters && (
        <Link
          href={`${storeBase}/operations/cash-registers`}
          onClick={() => setActivePanel(null)}
          className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onCashRegisters && BOTTOM_NAV_PANEL_ACTIVE)}
        >
          <HugeiconsIcon
            icon={CashierIcon}
            size={18}
            className={cn(
              "transition-all duration-75",
              onCashRegisters ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
            )}
          />
          <span>{labels.cashRegisters}</span>
        </Link>
      )}
      <Link
        href={`${storeBase}/operations/suppliers`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onSuppliers && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={ContainerTruck01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onSuppliers ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.suppliers}</span>
      </Link>
      <Link
        href={`${storeBase}/operations/purchase-orders`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onPurchaseOrders && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={Invoice01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onPurchaseOrders ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.supplierOrders}</span>
      </Link>
    </div>
  );
}
