"use client";

import { useScroll, useSpring, useTransform } from "framer-motion";

import {
  SECTION_HEADER_COMPACT_SPRING,
  SECTION_HEADER_COMPACT_THRESHOLD_PX,
} from "@/features/global/constants/section-header.constants";
import type { SectionHeaderCompactMotion } from "@/features/global/types/section-header.types";

/** Scroll-driven motion values for the section header's title row (see SectionHeaderTitle). */
export function useSectionHeaderCompact(): SectionHeaderCompactMotion {
  const { scrollY } = useScroll();
  const rawProgress = useTransform(scrollY, [0, SECTION_HEADER_COMPACT_THRESHOLD_PX], [0, 1], { clamp: true });
  const progress = useSpring(rawProgress, SECTION_HEADER_COMPACT_SPRING);

  const titleScale = useTransform(progress, [0, 1], [1, 0.85]);
  const titleY = useTransform(progress, [0, 1], [0, 5]);
  const badgeOpacity = useTransform(progress, [0, 0.55, 1], [1, 1, 0]);
  const badgeScale = useTransform(progress, [0, 1], [1, 0.85]);
  const badgeMaxWidth = useTransform(progress, [0, 1], [160, 0]);
  const descriptionOpacity = useTransform(progress, [0, 0.6, 1], [1, 1, 0]);
  const descriptionMaxHeight = useTransform(progress, [0, 1], [24, 0]);

  return { titleScale, titleY, badgeOpacity, badgeScale, badgeMaxWidth, descriptionOpacity, descriptionMaxHeight };
}
