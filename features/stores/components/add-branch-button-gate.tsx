"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { CreateBranchForm } from "@/features/stores/components/create-branch-form/create-branch-form";
import type { AddBranchButtonGateProps } from "@/features/stores/types/gate";
import { ACCOUNT_TYPES, hasReachedBranchesPerStoreLimit } from "@/features/subscriptions/config";

/**
 * AddBranchButtonGate Component
 *
 * Wraps the branch creation button with access control logic based on account limits.
 * Shows a disabled button with upgrade tooltip when the store has reached its branch limit.
 *
 * Uses centralized ACCOUNT_LIMITS config for limit checks:
 * - FREE: limited branches per store
 * - PRO: more branches per store
 * - ENTERPRISE: unlimited
 *
 * @example
 * ```tsx
 * <AddBranchButtonGate
 *   currentBranchCount={2}
 *   accountType="FREE"
 *   storeId="store-123"
 * />
 * ```
 */
export function AddBranchButtonGate({
  currentBranchCount,
  accountType,
  storeId,
  className,
}: AddBranchButtonGateProps) {
  const t = useTranslations("store.createBranch");

  const isLimitReached = hasReachedBranchesPerStoreLimit(accountType, currentBranchCount);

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
            <Button disabled size="field" className={className} startIcon={<Plus className="size-4" />} hideTextOnMobile aria-label={t("button")}>
              <span className="text-xs font-medium">{t("button")}</span>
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
    <CreateBranchForm
      storeId={storeId}
      trigger={
        <Button size="field" className={className} startIcon={<Plus className="size-4" />} hideTextOnMobile aria-label={t("button")}>
          <span className="text-xs font-medium">{t("button")}</span>
        </Button>
      }
    />
  );
}
