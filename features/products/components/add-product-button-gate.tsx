"use client";

import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { CreateProductForm } from "@/features/products/components/create-form/create-product-form";
import type { AddProductButtonGateProps } from "@/features/products/types/gate";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import { ACCOUNT_TYPES, hasReachedProductsPerStoreLimit } from "@/features/subscriptions/config";

/**
 * AddProductButtonGate Component
 *
 * Wraps the product creation button with access control logic based on account limits.
 * Shows a disabled button with upgrade tooltip when the store has reached its product limit.
 *
 * Uses centralized ACCOUNT_LIMITS config for limit checks:
 * - FREE: limited products per store
 * - PRO: more products per store
 * - ENTERPRISE: unlimited
 *
 * @example
 * ```tsx
 * <AddProductButtonGate
 *   currentProductCount={15}
 *   accountType="FREE"
 *   storeId="store-123"
 * />
 * ```
 */
export function AddProductButtonGate({
  currentProductCount,
  accountType,
  storeId,
  className,
}: AddProductButtonGateProps) {
  const t = useTranslations("product.create");

  const isLimitReached = hasReachedProductsPerStoreLimit(accountType, currentProductCount);

  // Get upgrade tooltip message based on account type
  const getUpgradeTooltip = () => {
    switch (accountType) {
      case ACCOUNT_TYPES.FREE:
        return t("upgradeTooltip.free");
      case ACCOUNT_TYPES.PRO:
        return t("upgradeTooltip.pro");
      default:
        return "";
    }
  };

  // If limit reached, show disabled button with tooltip
  if (isLimitReached) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="cursor-not-allowed">
            <Button disabled className={className} startIcon={<PlusIcon />}>
              {t("button")}
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <p>{getUpgradeTooltip()}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  // If within limit, render button normally
  return (
    <CreateProductForm
      storeId={storeId}
      trigger={
        <Button className={className} startIcon={<PlusIcon />}>
          {t("button")}
        </Button>
      }
    />
  );
}
