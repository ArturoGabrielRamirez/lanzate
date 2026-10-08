import { TrendingDown, TrendingUp } from "lucide-react";

import { formatNumber } from "@/features/global/utils";
import type { ProductPricingChangeBadgeProps } from "@/features/products/types/components";
import { cn } from "@/features/shadcn/utils/cn";

export function ProductPricingChangeBadge({
  pct,
}: ProductPricingChangeBadgeProps) {
  const positive = pct >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;

  return (
    <span
      className={cn(
        "flex items-center gap-1 text-xs font-medium tabular-nums",
        positive ? "text-emerald-500" : "text-destructive",
      )}
    >
      <Icon className="h-3 w-3" />
      {positive ? "+" : ""}
      {formatNumber(pct, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%
    </span>
  );
}
