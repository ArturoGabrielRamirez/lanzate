"use client";

import {
  Clock01Icon,
  CreditCardIcon,
  CreditCardPosIcon,
  LegalDocument01Icon,
  Settings01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePathname } from "next/navigation";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { cn } from "@/features/shadcn/utils/cn";
import {
  BOTTOM_NAV_PANEL_ACTIVE,
  BOTTOM_NAV_PANEL_SHARED_HOVER,
} from "@/features/stores/constants/bottom-nav-store.constants";
import type { SettingsActionsPanelProps } from "@/features/stores/types";
import { Link } from "@/i18n/navigation";

export function SettingsActionsPanel({ storeBase, labels }: SettingsActionsPanelProps) {
  const pathname = usePathname();
  const { setActivePanel } = useBottomNav();
  const onHistory = pathname.includes(`${storeBase}/history`);
  const onGeneral = pathname.includes(`${storeBase}/settings/general`);
  const onPayments = pathname.includes(`${storeBase}/settings/payments`);
  const onPos = pathname.includes(`${storeBase}/settings/pos`);
  const onLegal = pathname.includes(`${storeBase}/settings/legal`);

  return (
    <div className="space-y-0.5 p-1.5 py-0.5">
      <Link
        href={`${storeBase}/history`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onHistory && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={Clock01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onHistory ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.history}</span>
      </Link>
      <Link
        href={`${storeBase}/settings/general`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onGeneral && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={Settings01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onGeneral ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.generalSettings}</span>
      </Link>
      <Link
        href={`${storeBase}/settings/payments`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onPayments && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={CreditCardIcon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onPayments ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.paymentSettings}</span>
      </Link>
      <Link
        href={`${storeBase}/settings/pos`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onPos && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={CreditCardPosIcon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onPos ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.posSettings}</span>
      </Link>
      <Link
        href={`${storeBase}/settings/legal`}
        onClick={() => setActivePanel(null)}
        className={cn(BOTTOM_NAV_PANEL_SHARED_HOVER, onLegal && BOTTOM_NAV_PANEL_ACTIVE)}
      >
        <HugeiconsIcon
          icon={LegalDocument01Icon}
          size={18}
          className={cn(
            "transition-all duration-75",
            onLegal ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
        <span>{labels.legalSettings}</span>
      </Link>
    </div>
  );
}
