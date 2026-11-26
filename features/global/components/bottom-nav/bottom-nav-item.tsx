"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import type { BottomNavItemProps } from "@/features/global/types/bottom-nav.types";
import { cn } from "@/features/shadcn/utils/cn";
import { Link } from "@/i18n/navigation";

export function BottomNavItem({
  item,
  isActivePanel,
  onPanelToggle,
}: BottomNavItemProps) {
  const pathname = usePathname();
  const { setActivePanel } = useBottomNav();

  const isActive =
    item.active !== undefined
      ? item.active
      : item.href
        ? pathname.includes(item.href)
        : false;

  const isHighlighted = isActive || isActivePanel;

  const content = (
    <motion.div
      whileTap={{ scale: 0.88 }}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors relative aspect-square h-full mx-auto",
        isHighlighted
          ? "text-foreground"
          : "text-muted-foreground"
      )}
    >
      {isHighlighted && (
        <motion.span
          layoutId="bottom-nav-bubble"
          className="absolute inset-0 bg-accent rounded-2xl z-0"
          transition={{ type: "spring", bounce: 0.19, duration: 0.4 }}
        />
      )}
      <HugeiconsIcon
        icon={item.icon}
        className={cn(
          "size-5 relative z-10 transition-colors",
          isHighlighted ? "text-foreground" : "text-muted-foreground"
        )}
      />
      {!item.hideLabel && (
        <span className="text-[10px] font-medium relative z-10 leading-none truncate max-w-10/12 px-1 hidden md:inline">
          {item.label}
        </span>
      )}
    </motion.div>
  );

  const domId = `bottom-nav-item-${item.id}`;

  if (item.panel) {
    return (
      // Exception: a tab of the bottom bar, whose look (icon over label, full height) is the bar's own and not a Button's
      <button id={domId} onClick={() => onPanelToggle(item.id)} className="cursor-pointer flex-1 h-full flex">
        {content}
      </button>
    );
  }

  if (item.onClick) {
    return (
      // Exception: a tab of the bottom bar, whose look (icon over label, full height) is the bar's own and not a Button's
      <button id={domId} onClick={item.onClick} className="cursor-pointer flex-1 h-full flex">
        {content}
      </button>
    );
  }

  if (item.href) {
    return <Link id={domId} href={item.href} onClick={() => setActivePanel(null)} className="flex-1 h-full flex">{content}</Link>;
  }

  return <div id={domId} className="flex-1 h-full flex">{content}</div>;
}
