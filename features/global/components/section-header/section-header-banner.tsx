"use client";

import { EntityBanner } from "@/features/global/components/entity-banner/entity-banner";
import {
  SECTION_HEADER_BANNER_CLASSNAME,
  SECTION_HEADER_BANNER_CONTENT_CLASSNAME,
  SECTION_HEADER_BANNER_COVER_CLASSNAME,
  SECTION_HEADER_BANNER_COVER_WITH_RULE_CLASSNAME,
  SECTION_HEADER_BANNER_INNER_CLASSNAME,
  SECTION_HEADER_COMPACT_THRESHOLD_PX,
} from "@/features/global/constants/section-header.constants";
import type { SectionHeaderBannerProps } from "@/features/global/types/section-header.types";

/**
 * Sticky banner at the top of a section (store admin, profile): EntityBanner
 * with the section look (square, inside the page container, compacts on scroll,
 * no bottom rule at lg because SectionTopNav draws it). Each section passes its
 * own content (title, description, toolbar, images, edit handlers).
 */
export function SectionHeaderBanner({ children, bottomRule = false, ...bannerProps }: SectionHeaderBannerProps) {
  return (
    <header className="sticky top-0 z-10">
      <EntityBanner
        {...bannerProps}
        size="base"
        avatarPosition="inside"
        autoCompactOnScroll
        compactOnScrollThreshold={SECTION_HEADER_COMPACT_THRESHOLD_PX}
        className={SECTION_HEADER_BANNER_CLASSNAME}
        innerClassName={SECTION_HEADER_BANNER_INNER_CLASSNAME}
        bannerClassName={
          bottomRule ? SECTION_HEADER_BANNER_COVER_WITH_RULE_CLASSNAME : SECTION_HEADER_BANNER_COVER_CLASSNAME
        }
        contentClassName={SECTION_HEADER_BANNER_CONTENT_CLASSNAME}
        grainy={false}
      />
      {children}
    </header>
  );
}
