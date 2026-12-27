"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { InviteEmployeeDialog } from "@/features/employees/components/invite-employee-dialog";
import type { InviteEmployeeButtonGateProps } from "@/features/employees/types/gate";
import { Button } from "@/features/global/components/button/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { ACCOUNT_TYPES, hasReachedEmployeesPerStoreLimit } from "@/features/subscriptions/config";

/**
 * InviteEmployeeButtonGate Component
 *
 * Wraps the employee invitation button with access control logic based on account limits.
 * Shows a disabled button with upgrade tooltip when the store has reached its employee limit.
 *
 * The currentEmployeeCount should include both active employees AND pending invitations.
 *
 * Uses centralized ACCOUNT_LIMITS config for limit checks:
 * - FREE: limited employees per store
 * - PRO: more employees per store
 * - ENTERPRISE: unlimited
 *
 * @example
 * ```tsx
 * <InviteEmployeeButtonGate
 *   currentEmployeeCount={3}
 *   accountType="FREE"
 *   storeId="store-123"
 *   subdomain="my-store"
 * />
 * ```
 */
export function InviteEmployeeButtonGate({
  currentEmployeeCount,
  accountType,
  storeId,
  subdomain,
  className,
}: InviteEmployeeButtonGateProps) {
  const t = useTranslations("employees.invite");
  const [isOpen, setIsOpen] = useState(false);

  const isLimitReached = hasReachedEmployeesPerStoreLimit(accountType, currentEmployeeCount);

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
            <Button disabled size="field" className={className} startIcon={<UserPlus className="size-4" />} hideTextOnMobile aria-label={t("button")}>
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

  // If within limit, render button that opens the invite dialog
  return (
    <>
      <Button
        size="field"
        className={className}
        startIcon={<UserPlus className="size-4" />}
        onClick={() => setIsOpen(true)}
        hideTextOnMobile
        aria-label={t("button")}
      >
        {t("button")}
      </Button>
      <InviteEmployeeDialog
        storeId={storeId}
        subdomain={subdomain}
        open={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  );
}
