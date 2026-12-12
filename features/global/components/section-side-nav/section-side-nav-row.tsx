"use client";

import { useState } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { Item } from "@/features/global/components/item/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import {
  SECTION_SIDEBAR_ROW_COLLAPSED_CLASSNAME,
  SECTION_SIDEBAR_ROW_EXPANDED_CLASSNAME,
  SECTION_SIDEBAR_ROW_FADE_CLASSNAME,
  SECTION_SIDEBAR_ROW_MIN_WIDTH_CLASSNAME,
} from "@/features/global/constants/section-layout.constants";
import type { SectionSideNavRowProps } from "@/features/global/types/section-side-nav.types";
import { cn } from "@/features/shadcn/utils/cn";
import { Link } from "@/i18n/navigation";

/** One row of SectionSideNav: a link, a button (onClick) or a disabled entry. */
export function SectionSideNavRow({ item, collapsed }: SectionSideNavRowProps) {
  // Only the collapsed rail needs the label as a tooltip. The Tooltip stays
  // mounted in both states (just never opens while expanded): wrapping it
  // conditionally would remount the row and skip the label's fade.
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const badgeCount = item.badge ?? 0;
  const hasBadge = badgeCount > 0;

  const content = (
    <Item
      layout="horizontal"
      icon={item.icon}
      label={item.label}
      suffix={
        hasBadge ? (
          <Badge shape="circle" variant="default" className="aspect-auto h-4 w-auto min-w-4 px-1 text-[10px]">
            {badgeCount > 99 ? "99+" : badgeCount}
          </Badge>
        ) : undefined
      }
      // The count pill is clipped away on the rail: show a dot on the icon instead.
      showStatusDot={collapsed && hasBadge}
      statusDotColor="error"
      onClick={item.disabled ? undefined : item.onClick}
      interactive={!item.disabled}
      aria-disabled={item.disabled || undefined}
      rounded="none"
      iconRounded="control"
      padding="sm"
      size="sm"
      // On the rail the icon is the whole row: bigger box (px-3 keeps it centered in the same 60px)
      iconSize={collapsed ? "md" : "sm"}
      iconVariant={item.active ? "primary" : "ghost"}
      variant={item.active ? "primary" : "ghost"}
      hover="primary"
      shortcutKey={collapsed || item.disabled ? undefined : item.shortcut?.[0]}
      className={cn(
        "w-full",
        collapsed ? "px-3" : "px-4",
        SECTION_SIDEBAR_ROW_MIN_WIDTH_CLASSNAME,
        SECTION_SIDEBAR_ROW_FADE_CLASSNAME,
        collapsed ? SECTION_SIDEBAR_ROW_COLLAPSED_CLASSNAME : SECTION_SIDEBAR_ROW_EXPANDED_CLASSNAME,
        item.active ? "bg-primary/20 text-primary" : "bg-transparent text-muted-foreground",
        item.disabled && "opacity-50",
      )}
    />
  );

  return (
    <Tooltip open={collapsed && tooltipOpen} onOpenChange={setTooltipOpen}>
      <TooltipTrigger asChild>
        {item.href && !item.disabled ? (
          <Link id={item.id} href={item.href}>{content}</Link>
        ) : (
          content
        )}
      </TooltipTrigger>
      <TooltipContent side="right">
        <Text size="inherit" tone="inherit">{item.label}</Text>
      </TooltipContent>
    </Tooltip>
  );
}
