"use client";

import { Edit01Icon, Package01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePathname } from "next/navigation";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { cn } from "@/features/shadcn/utils/cn";
import {
  BOTTOM_NAV_PANEL_ACTIVE,
  BOTTOM_NAV_PANEL_SHARED_HOVER,
} from "@/features/stores/constants/bottom-nav-store.constants";
import type { ProductsActionsPanelProps } from "@/features/stores/types";
import { Link } from "@/i18n/navigation";

export function ProductsActionsPanel({ storeBase, labels }: ProductsActionsPanelProps) {
  const pathname = usePathname();
  const { setActivePanel } = useBottomNav();
  const onCategories = pathname.includes(`${storeBase}/products/categories`);
  const onProducts = pathname.includes(`${storeBase}/products`) && !onCategories;

  return (
    <div className="space-y-0.5 p-1.5 py-0.5">
      <Link
        href={`${storeBase}/products`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onProducts && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={Package01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onProducts ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.products}</span>
      </Link>
      <Link
        href={`${storeBase}/products/categories`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onCategories && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={Edit01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onCategories ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.categories}</span>
      </Link>
    </div>
  );
}
