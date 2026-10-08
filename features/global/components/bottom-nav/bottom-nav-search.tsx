"use client";

import { Search01Icon, MultiplicationSignIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

import { BOTTOM_NAV_SPRING } from "@/features/global/constants/bottom-nav.constants";
import type { BottomNavSearchProps } from "@/features/global/types/bottom-nav.types";

export function BottomNavSearch({
  isExpanded,
  onExpand,
  onCollapse,
}: BottomNavSearchProps) {
  const t = useTranslations('layout.bottomNavSearch')
  const inputRef = useRef<HTMLInputElement>(null);

  const handleExpand = () => {
    onExpand();
    setTimeout(() => inputRef.current?.focus(), 150);
  };

  return (
    <motion.div
      layout
      transition={BOTTOM_NAV_SPRING}
      onClick={() => !isExpanded && handleExpand()}
      className={`flex items-center gap-0 rounded-full cursor-pointer h-full overflow-hidden ${
        isExpanded ? "flex-1" : ""
      }`}
    >
      <div className="shrink-0 flex items-center justify-center w-10 h-10">
        <HugeiconsIcon
          icon={Search01Icon}
          className="w-5 h-5 text-muted-foreground"
        />
      </div>

      <motion.div
        initial={false}
        animate={{
          width: isExpanded ? "auto" : "0px",
          opacity: isExpanded ? 1 : 0,
          filter: isExpanded ? "blur(0px)" : "blur(4px)",
        }}
        transition={BOTTOM_NAV_SPRING}
        className="overflow-hidden flex items-center"
      >
        <input
          ref={inputRef}
          type="text"
          placeholder={t('placeholder')}
          className="border-0 outline-none bg-transparent text-sm focus-visible:ring-0 focus-visible:ring-offset-0 w-40 text-foreground placeholder:text-muted-foreground"
          onClick={(e) => e.stopPropagation()}
        />
      </motion.div>

      {isExpanded && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={(e) => {
            e.stopPropagation();
            onCollapse();
          }}
          className="shrink-0 flex items-center justify-center w-8 h-8 cursor-pointer"
        >
          <HugeiconsIcon
            icon={MultiplicationSignIcon}
            className="w-4 h-4 text-muted-foreground"
          />
        </motion.button>
      )}
    </motion.div>
  );
}
