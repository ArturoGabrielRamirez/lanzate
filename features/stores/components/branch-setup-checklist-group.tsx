"use client";

import { createContext, useCallback, useContext, useState } from "react";

type ReportDismissed = (dismissKey: string, dismissed: boolean) => void;

const BranchSetupVisibilityContext = createContext<ReportDismissed | null>(null);

export function useReportBranchSetupDismissed(): ReportDismissed | null {
  return useContext(BranchSetupVisibilityContext);
}

interface BranchSetupChecklistGroupProps {
  /** dismissKey of every checklist card currently rendered (one per incomplete branch) */
  dismissKeys: string[];
  /** Whether at least one branch is missing payment methods — that warning is never dismissible, so its presence alone must keep the group visible */
  hasAnyPaymentWarning: boolean;
  children: React.ReactNode;
}

/**
 * BranchSetupChecklistGroup
 *
 * Wraps the per-branch cards rendered by BranchSetupChecklist. Each
 * BranchSetupChecklistShell only knows its own localStorage-backed
 * dismissed flag and nulls itself out client-side after hydration — the
 * server has no way to know that in advance, so it still renders the
 * gap-3 wrapper div around them. When every card ends up dismissed (and
 * there's no non-dismissible payment warning), that wrapper would
 * otherwise sit in the DOM empty, and the parent page's flex `gap` still
 * reserves space around it even at zero height (app/[locale]/(private)/
 * stores/[subdomain]/operations/page.tsx).
 *
 * This component tracks dismissal centrally via context so it can return
 * null itself — removing the wrapper from the DOM entirely — once every
 * card has reported back as dismissed.
 */
export function BranchSetupChecklistGroup({
  dismissKeys,
  hasAnyPaymentWarning,
  children,
}: BranchSetupChecklistGroupProps) {
  const [dismissedMap, setDismissedMap] = useState<Record<string, boolean>>({});

  const reportDismissed = useCallback<ReportDismissed>((dismissKey, dismissed) => {
    setDismissedMap((prev) =>
      prev[dismissKey] === dismissed ? prev : { ...prev, [dismissKey]: dismissed }
    );
  }, []);

  const allReported = dismissKeys.every((key) => key in dismissedMap);
  const allDismissed = dismissKeys.every((key) => dismissedMap[key]);

  if (!hasAnyPaymentWarning && dismissKeys.length > 0 && allReported && allDismissed) {
    return null;
  }

  return (
    <BranchSetupVisibilityContext.Provider value={reportDismissed}>
      <div className="flex flex-col gap-3 @6xl:w-130 @6xl:shrink-0">{children}</div>
    </BranchSetupVisibilityContext.Provider>
  );
}
