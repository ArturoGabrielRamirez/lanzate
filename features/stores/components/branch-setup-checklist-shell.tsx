"use client";

import { ChevronDown } from "lucide-react";
import { useState, useEffect, useRef } from "react";

import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import { useMaxWidth } from "@/features/global/hooks/use-max-width";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { cn } from "@/features/shadcn/utils/cn";
import { useReportBranchSetupDismissed } from "@/features/stores/components/branch-setup-checklist-group";
import { BRANCH_SETUP_CHECKLIST_DISMISSED_KEY, BRANCH_SETUP_COMPACT_BREAKPOINT } from "@/features/stores/constants";
import type { BranchSetupChecklistShellProps } from "@/features/stores/types/components";

export function BranchSetupChecklistShell({
  title,
  description,
  labels,
  dismissKey,
  children,
}: BranchSetupChecklistShellProps) {
  const [dismissed, setDismissed] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const reportDismissed = useReportBranchSetupDismissed();
  const isMobile = useIsMobile();
  const isCompact = useMaxWidth(BRANCH_SETUP_COMPACT_BREAKPOINT);
  const hasAppliedInitialExpanded = useRef(false);

  const storageKey = `${BRANCH_SETUP_CHECKLIST_DISMISSED_KEY}:${dismissKey}`;

  useEffect(() => {
    const isDismissed = !!localStorage.getItem(storageKey);
    setDismissed(isDismissed);
    reportDismissed?.(dismissKey, isDismissed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Starts collapsed on mobile so the checklist doesn't eat the whole
  // screen on first load. useIsMobile defaults to false for one tick before
  // it resolves, so this only commits once it actually reports true — the
  // ref then stops it from re-firing (and fighting a manual toggle) if the
  // viewport crosses the breakpoint later, e.g. on device rotation.
  useEffect(() => {
    if (isMobile && !hasAppliedInitialExpanded.current) {
      hasAppliedInitialExpanded.current = true;
      setExpanded(false);
    }
  }, [isMobile]);

  if (dismissed) return null;

  const handleDismiss = () => {
    localStorage.setItem(storageKey, "1");
    setDismissed(true);
    reportDismissed?.(dismissKey, true);
  };

  return (
    <BaseCard
      variant="info"
      padding="none"
      rounded="sm"
      size="sm"
      grainy
      divided
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      <BaseCardHeader title={title} description={description}/>
      <BaseCardExpandable
        className={cn(!expanded ? "border-none" : "border-t")}
      >
        <BaseCardContent className="flex flex-col gap-2">
          {children}
        </BaseCardContent>
      </BaseCardExpandable>
      <BaseCardFooter align="end">
        <CancelButton
          iconOnly={isCompact}
          size={isCompact ? "icon" : undefined}
          tooltip={isCompact ? labels.dismiss : undefined}
          aria-label={labels.dismiss}
          onClick={handleDismiss}
        >
          {labels.dismiss}
        </CancelButton>
        <Button
          variant="outline"
          size={isCompact ? "icon" : undefined}
          tooltip={isCompact ? (expanded ? labels.minimize : labels.expand) : undefined}
          aria-label={expanded ? labels.minimize : labels.expand}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <ChevronDown
            className={cn(
              "transition-transform duration-200",
              expanded && "rotate-180",
            )}
          />
          {!isCompact && (
            <span>{expanded ? labels.minimize : labels.expand}</span>
          )}
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
