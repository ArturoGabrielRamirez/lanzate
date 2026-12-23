"use client";

import { Container } from "@/features/global/components/container";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import {
  SECTION_TOP_NAV_BAR_CLASS,
  SECTION_TOP_NAV_CORNER_MARK_CLASS,
  SECTION_TOP_NAV_CORNER_MARK_END_CLASS,
  SECTION_TOP_NAV_CORNER_MARK_SEAM_CLASS,
  SECTION_TOP_NAV_CORNER_MARK_START_CLASS,
  SECTION_TOP_NAV_INNER_CLASS,
  SECTION_TOP_NAV_TAB_ACTIVE_CLASS,
  SECTION_TOP_NAV_TAB_CLASS,
  SECTION_TOP_NAV_TAB_INACTIVE_CLASS,
} from "@/features/global/constants/section-top-nav.constants";
import { useSectionSidebar } from "@/features/global/hooks/use-section-sidebar";
import type { SectionTopNavProps } from "@/features/global/types/section-top-nav.types";
import { cn } from "@/features/shadcn/utils/cn";
import { Link } from "@/i18n/navigation";

/**
 * Horizontal tabs under a section header (store admin, profile). Purely visual:
 * each section builds its own items (routes, permissions, active state) and
 * passes them in, so a style change here reaches every section at once.
 * Must render inside SectionSidebarLayout (its `header` slot): the seam corner
 * mark follows the sidebar width from that layout's context.
 */
export function SectionTopNav({ items, actions }: SectionTopNavProps) {
  const { sidebarWidthClassName } = useSectionSidebar();

  return (
    <div className={SECTION_TOP_NAV_BAR_CLASS}>
      <Container innerClassName={cn(SECTION_TOP_NAV_INNER_CLASS, sidebarWidthClassName)} className="px-0">
        <span
          aria-hidden="true"
          data-corner-mark="start"
          className={cn(SECTION_TOP_NAV_CORNER_MARK_CLASS, SECTION_TOP_NAV_CORNER_MARK_START_CLASS)}
        />
        <span
          aria-hidden="true"
          data-corner-mark="seam"
          className={cn(SECTION_TOP_NAV_CORNER_MARK_CLASS, SECTION_TOP_NAV_CORNER_MARK_SEAM_CLASS)}
        />
        <span
          aria-hidden="true"
          data-corner-mark="end"
          className={cn(SECTION_TOP_NAV_CORNER_MARK_CLASS, SECTION_TOP_NAV_CORNER_MARK_END_CLASS)}
        />
        <nav className="flex items-center gap-2 overflow-x-auto flex-1">
          {items.map((item) => (
            <Link
              key={item.key}
              id={item.id}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                SECTION_TOP_NAV_TAB_CLASS,
                item.active ? SECTION_TOP_NAV_TAB_ACTIVE_CLASS : SECTION_TOP_NAV_TAB_INACTIVE_CLASS,
              )}
            >
              <span className="flex items-center gap-1.5">
                {item.label}
                <InlineShortcut keys={[item.shortcut]} className="ml-0" />
              </span>
            </Link>
          ))}
        </nav>
        {actions && <div className="ml-auto shrink-0 flex items-center py-1">{actions}</div>}
      </Container>
    </div>
  );
}
