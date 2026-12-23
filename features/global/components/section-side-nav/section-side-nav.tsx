"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Fragment } from "react";

import { Button } from "@/features/global/components/button/button";
import { SectionSideNavGroupHeading } from "@/features/global/components/section-side-nav/section-side-nav-group-heading";
import { SectionSideNavRow } from "@/features/global/components/section-side-nav/section-side-nav-row";
import {
  SECTION_SIDEBAR_HOTKEY_LABEL,
  SECTION_SIDEBAR_ID,
  SECTION_SIDEBAR_TOGGLE_CLASSNAME,
} from "@/features/global/constants/section-layout.constants";
import { useSectionSidebar } from "@/features/global/hooks/use-section-sidebar";
import type { SectionSideNavProps } from "@/features/global/types/section-side-nav.types";
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Left column of a section layout (store admin, profile). Purely visual: each
 * section builds its rows (routes, permissions, tour ids) and passes them in.
 * Must render inside SectionSidebarLayout, which owns the collapse state.
 *
 * Same sheet as the content column (SectionPageFrame): the tag/rev bar holds the
 * section name and the toggle. justify-between in that bar lets the tag truncate
 * away while the toggle rides the shrinking edge onto the rail.
 * border-r-0: the content sheet's left border is the shared seam.
 */
export function SectionSideNav({ sectionLabel, backItem, sectionItems, footerItems, toggleLabels }: SectionSideNavProps) {
  const { collapsed, toggleCollapsed } = useSectionSidebar();
  const toggleLabel = collapsed ? toggleLabels.expand : toggleLabels.collapse;

  return (
    <aside
      id={SECTION_SIDEBAR_ID}
      data-collapsed={collapsed}
      className="hidden lg:flex flex-col h-full z-20"
    >
      <BlueprintFrame
        tag={sectionLabel}
        rev={
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapsed}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            aria-controls={SECTION_SIDEBAR_ID}
            aria-keyshortcuts="Control+B Meta+B"
            tooltip={`${toggleLabel} (${SECTION_SIDEBAR_HOTKEY_LABEL})`}
            shortcutKey={SECTION_SIDEBAR_HOTKEY_LABEL}
            className={SECTION_SIDEBAR_TOGGLE_CLASSNAME}
          >
            {collapsed ? <PanelLeftOpen className="size-3.5" /> : <PanelLeftClose className="size-3.5" />}
          </Button>
        }
        fillHeight
        fixedPadding
        barClassName="gap-0"
        className="border-r-0"
      >
        {/* overflow-x-clip: while the column animates, rows keep their min width
            and their labels slide under this edge instead of re-truncating every
            frame. Clipped here, not on the sheet, so its corner marks stay whole. */}
        <div className="flex flex-col overflow-x-clip">
          <div className="flex flex-col">
            <SectionSideNavRow item={backItem} collapsed={collapsed} />
          </div>
          {sectionItems.length > 0 && (
            <nav className="flex flex-col">
              {sectionItems.map((item, index) => {
                const key = item.href ?? item.label;
                // Heading where the group changes (not on "first item of a group"),
                // so a filtered-out first entry still leaves the heading on the next one.
                const startsGroup = item.group !== undefined && item.group !== sectionItems[index - 1]?.group;
                return (
                  <Fragment key={key}>
                    {startsGroup && (
                      <SectionSideNavGroupHeading
                        label={item.group ?? ""}
                        collapsed={collapsed}
                        showSeparator={index > 0}
                      />
                    )}
                    <SectionSideNavRow item={item} collapsed={collapsed} />
                  </Fragment>
                );
              })}
            </nav>
          )}
          <div
            className={cn(
              "flex flex-col gap-1",
              sectionItems.length > 0 && "border-t border-border pt-3",
            )}
          >
            {footerItems.map((item) => (
              <SectionSideNavRow key={item.href ?? item.label} item={item} collapsed={collapsed} />
            ))}
          </div>
        </div>
      </BlueprintFrame>
    </aside>
  );
}
