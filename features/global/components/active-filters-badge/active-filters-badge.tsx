"use client";

import { Filter, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { ACTIVE_FILTERS_SLOT_CLASSNAME } from "@/features/global/constants/active-filters.constants";
import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants";
import type { ActiveFiltersBadgeProps } from "@/features/global/types/active-filters-badge.types";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * The one marker of a filter bar: how many filters are on, a button to clear
 * them, and the loading state (spinner instead of the filter icon) while the
 * filtered results arrive. Renders nothing when there is nothing to show.
 *
 * Placement is the same everywhere: last item of the row that holds the search
 * box and the filters button. `md:ml-auto` pushes it to the right end of that
 * row (before the page's primary action, if the row has one), and it is hidden
 * on mobile, where the filters button already shows the count.
 */
export function ActiveFiltersBadge({ count, onClear, isPending = false }: ActiveFiltersBadgeProps) {
  const t = useTranslations("global.activeFilters");

  if (count === 0 && !isPending) return null;

  return (
    <div className={ACTIVE_FILTERS_SLOT_CLASSNAME}>
      <Badge
        variant="primary"
        statusDot={false}
        aria-live="polite"
        aria-busy={isPending || undefined}
        // Same radius as the other controls of the row (the Badge is square elsewhere)
        className={cn("h-9 shrink-0 gap-2 animate-in fade-in duration-200", FIELD_RADIUS_CLASSNAME)}
      >
        {isPending ? (
          <Spinner size="sm" className="size-3" />
        ) : (
          <Filter aria-hidden="true" className="size-3" />
        )}
        <span>{count > 0 ? t("count", { count }) : t("loading")}</span>
        {count > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onClear}
            aria-label={t("clearAria")}
            noTooltip
            className="-mr-1 h-6 gap-1 px-1.5 font-mono text-[10px] uppercase text-primary hover:bg-primary/20 hover:text-primary"
          >
            <X aria-hidden="true" className="size-3" />
            {t("clear")}
          </Button>
        )}
      </Badge>
    </div>
  );
}
