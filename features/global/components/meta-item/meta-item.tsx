"use client";

import { Check } from "lucide-react";

import {
  Item,
  itemIconContainerVariants,
} from "@/features/global/components/item/item";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { DOT_COLOR_CLASS } from "@/features/global/constants/meta-item.constants";
import type {
  DotColor,
  MetaItemProps,
} from "@/features/global/types/meta-item.types";
import { cn } from "@/features/shadcn/utils/cn";

export type { DotColor, MetaItemProps };

export function MetaItem({
  keyLabel,
  value,
  icon,
  iconVariant,
  dotColor,
  showCheck,
}: MetaItemProps) {
  return (
    <Item
      layout="horizontal"
      size="sm"
      variant="ghost"
      padding="sm"
      rounded="none"
      className="flex-1"
    >
      <div
        className={cn(
          itemIconContainerVariants({ size: "sm", iconVariant }),
          "shrink-0 self-start mt-0.5",
        )}
      >
        {icon}
      </div>
      <div className="flex flex-col flex-1 min-w-0 gap-px">
        <Typography as="span" variant="eyebrow-sm" weight="semibold" className="tracking-wider leading-none">
          {keyLabel}
        </Typography>
        <span className="text-sm font-semibold leading-tight text-foreground truncate">
          {value}
        </span>
      </div>
      {showCheck && (
        <Check className="h-3 w-3 shrink-0 self-center text-emerald-500" />
      )}
      {dotColor && !showCheck && (
        <span
          className={cn(
            "h-2 w-2 rounded-full shrink-0 self-center",
            DOT_COLOR_CLASS[dotColor],
          )}
        />
      )}
    </Item>
  );
}
