"use client";

import { ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";

import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import { cn } from "@/features/shadcn/utils/cn";
import { useReportBranchSetupDismissed } from "@/features/stores/components/branch-setup-checklist-group";
import { BRANCH_SETUP_CHECKLIST_DISMISSED_KEY } from "@/features/stores/constants";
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

  const storageKey = `${BRANCH_SETUP_CHECKLIST_DISMISSED_KEY}:${dismissKey}`;

  useEffect(() => {
    const isDismissed = !!localStorage.getItem(storageKey);
    setDismissed(isDismissed);
    reportDismissed?.(dismissKey, isDismissed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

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
        <CancelButton onClick={handleDismiss}>
          <span className="hidden md:inline">{labels.dismiss}</span>
        </CancelButton>
        <Button variant="outline" onClick={() => setExpanded((prev) => !prev)}>
          <ChevronDown
            className={cn(
              "transition-transform duration-200",
              expanded && "rotate-180",
            )}
          />
          <span className="hidden md:inline">
            {expanded ? labels.minimize : labels.expand}
          </span>
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
