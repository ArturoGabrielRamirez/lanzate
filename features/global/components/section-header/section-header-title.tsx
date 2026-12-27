"use client";

import { motion } from "framer-motion";

import { Title } from "@/features/global/components/typography/title/title";
import { useSectionHeaderCompact } from "@/features/global/hooks/use-section-header-compact";
import type { SectionHeaderTitleProps } from "@/features/global/types/section-header.types";

/**
 * Title row of a section banner. One row that never wraps: when the toolbar
 * leaves little room, the name is cut with an ellipsis (min-w-0) and the badges
 * keep their size (shrink-0) instead of dropping under it.
 */
export function SectionHeaderTitle({ title, fadingBadges, persistentBadges }: SectionHeaderTitleProps) {
  const { titleScale, titleY, badgeOpacity, badgeScale, badgeMaxWidth } = useSectionHeaderCompact();

  return (
    <div className="flex items-end gap-2">
      <motion.div className="min-w-0 origin-left truncate" style={{ scale: titleScale, y: titleY }}>
        <Title size="lg" className="border-none leading-none pb-0 truncate mb-0">
          {title}
        </Title>
      </motion.div>
      {fadingBadges ? (
        <motion.div
          className="shrink-0 overflow-hidden"
          style={{ opacity: badgeOpacity, scale: badgeScale, maxWidth: badgeMaxWidth }}
        >
          {fadingBadges}
        </motion.div>
      ) : null}
      {persistentBadges ? <div className="shrink-0">{persistentBadges}</div> : null}
    </div>
  );
}
