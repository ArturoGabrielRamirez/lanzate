"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { CreateStoreButton } from "@/features/stores/components/create-store-button";
import type { CreateStoreButtonGateProps } from "@/features/stores/types/gate";
import { hasReachedStoreLimit, ACCOUNT_TYPES } from "@/features/subscriptions/config";

/**
 * CreateStoreButtonGate Component
 *
 * Wraps CreateStoreButton with access control logic based on account limits.
 * Shows a disabled button with upgrade tooltip when the user has reached
 * their store creation limit.
 *
 * Uses centralized ACCOUNT_LIMITS config for limit checks:
 * - FREE: 2 stores
 * - PRO: 5 stores
 * - ENTERPRISE: unlimited
 *
 * @example
 * ```tsx
 * <CreateStoreButtonGate
 *   currentStoreCount={2}
 *   accountType="FREE"
 * />
 * ```
 */
export function CreateStoreButtonGate({
  currentStoreCount,
  accountType,
  className,
  id,
}: CreateStoreButtonGateProps) {
  const t = useTranslations("store.create");
  const isMobile = useIsMobile();

  const isLimitReached = hasReachedStoreLimit(accountType, currentStoreCount);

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
    const upgradeMessage = getUpgradeTooltip();

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            className="cursor-not-allowed"
            onClick={isMobile ? () => toast.info(upgradeMessage) : undefined}
          >
            <CreateStoreButton disabled className={className} id={id} />
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <Text size="inherit" tone="inherit">{upgradeMessage}</Text>
        </TooltipContent>
      </Tooltip>
    );
  }

  // If within limit, render button normally
  return <CreateStoreButton className={className} id={id} />;
}
