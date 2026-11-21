"use client";

import { Filter, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { Spinner } from "@/features/global/components/spinner/spinner";
import type { ActiveFiltersBadgeProps } from "@/features/global/types/active-filters-badge.types";

/**
 * The one marker of a filter bar: how many filters are on, a button to clear
 * them, and the loading state (spinner instead of the filter icon) while the
 * filtered results arrive. Goes in the same row as the search box and the
 * filters button, so it never adds an empty row under the bar; renders nothing
 * when there is nothing to show. Same 36px height as the rest of the row.
 */
export function ActiveFiltersBadge({ count, onClear, isPending = false }: ActiveFiltersBadgeProps) {
  const t = useTranslations("global.activeFilters");

  if (count === 0 && !isPending) return null;

  return (
    <Badge
      variant="primary"
      statusDot={false}
      aria-live="polite"
      aria-busy={isPending || undefined}
      className="h-9 shrink-0 gap-2 animate-in fade-in duration-200"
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
  );
}
