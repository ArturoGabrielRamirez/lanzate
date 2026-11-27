"use client";

import { motion } from "framer-motion";

import { Text } from "@/features/global/components/typography/text/text";
import { useSectionHeaderCompact } from "@/features/global/hooks/use-section-header-compact";
import type { SectionHeaderDescriptionProps } from "@/features/global/types/section-header.types";

/** Description line of a section banner; folds away as the banner compacts. */
export function SectionHeaderDescription({ children }: SectionHeaderDescriptionProps) {
  const { descriptionOpacity, descriptionMaxHeight } = useSectionHeaderCompact();

  return (
    <motion.div style={{ opacity: descriptionOpacity, maxHeight: descriptionMaxHeight, overflow: "hidden" }}>
      <Text size="xs" truncate leading="snug" className="text-muted-foreground/90">
        {children}
      </Text>
    </motion.div>
  );
}
