"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";

import type { BottomNavItemProps } from "@/features/global/types/bottom-nav.types";
import { cn } from "@/features/shadcn/utils/cn";
import { Link } from "@/i18n/navigation";

export function BottomNavItem({
  item,
  isActivePanel,
  onPanelToggle,
}: BottomNavItemProps) {
  const pathname = usePathname();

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
        "flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-2xl transition-colors relative min-w-[52px]",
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
          "w-5 h-5 relative z-10 transition-colors",
          isHighlighted ? "text-foreground" : "text-muted-foreground"
        )}
      />
      <span className="text-[10px] font-medium relative z-10 leading-none whitespace-nowrap">
        {item.label}
      </span>
    </motion.div>
  );

  if (item.panel) {
    return (
      <button onClick={() => onPanelToggle(item.id)} className="cursor-pointer">
        {content}
      </button>
    );
  }

  if (item.onClick) {
    return (
      <button onClick={item.onClick} className="cursor-pointer">
        {content}
      </button>
    );
  }

  if (item.href) {
    return <Link href={item.href}>{content}</Link>;
  }

  return <div>{content}</div>;
}
