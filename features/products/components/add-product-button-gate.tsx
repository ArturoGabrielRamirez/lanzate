"use client";

import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { CreateProductForm } from "@/features/products/components/create-form/create-product-form";
import type { AddProductButtonGateProps } from "@/features/products/types/gate";
import { ACCOUNT_TYPES, hasReachedProductsPerStoreLimit } from "@/features/subscriptions/config";

/**
 * AddProductButtonGate Component
 *
 * Wraps the product creation button with access control logic based on:
 * 1. Employee permission check — when `canCreate` is false, the button is hidden entirely.
 * 2. Account limits — when the store has reached its product limit, shows a disabled
 *    button with upgrade tooltip.
 *
 * @example
 * ```tsx
 * <AddProductButtonGate
 *   currentProductCount={15}
 *   accountType="FREE"
 *   storeId="store-123"
 *   canCreate={true}
 * />
 * ```
 */
export function AddProductButtonGate({
  currentProductCount,
  accountType,
  storeId,
  className,
  canCreate = true,
  hideTextOnMobile = false,
}: AddProductButtonGateProps) {
  const t = useTranslations("product.create");

  // If the user doesn't have create permission, render nothing
  if (!canCreate) {
    return null;
  }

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
            <Button disabled size="field" className={className} startIcon={<PlusIcon />} hideTextOnMobile={hideTextOnMobile}>
              {t("button")}
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <Text size="inherit" tone="inherit">{getUpgradeTooltip()}</Text>
        </TooltipContent>
      </Tooltip>
    );
  }

  // If within limit, render button normally
  return (
    <CreateProductForm
      storeId={storeId}
      isFirstProduct={currentProductCount === 0}
      trigger={
        <Button size="field" className={className} startIcon={<PlusIcon />} hideTextOnMobile={hideTextOnMobile}>
          {t("button")}
        </Button>
      }
    />
  );
}
