import { Text } from "@/features/global/components/typography/text/text";
import { SECTION_SIDEBAR_ROW_MIN_WIDTH_CLASSNAME } from "@/features/global/constants/section-layout.constants";
import type { SectionSideNavGroupHeadingProps } from "@/features/global/types/section-side-nav.types";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Group heading of SectionSideNav, drawn where `NavBtn.group` changes.
 * Expanded: a small muted label (an empty label is just the separator line).
 * Rail: only the thin line, no text. The line is left out above the first group.
 * Same min width and gutter as the rows, so the label slides under the clipped
 * edge instead of re-wrapping while the column animates.
 */
export function SectionSideNavGroupHeading({ label, collapsed, showSeparator }: SectionSideNavGroupHeadingProps) {
  const showLabel = !collapsed && label !== "";

  if (!showLabel && !showSeparator) return null;

  return (
    <div
      data-slot="section-side-nav-group-heading"
      role="presentation"
      className={cn(
        "px-4",
        SECTION_SIDEBAR_ROW_MIN_WIDTH_CLASSNAME,
        showSeparator && "border-t border-border",
        showLabel ? "pt-3 pb-1" : "pt-1",
      )}
    >
      {showLabel && <Text size="caption">{label}</Text>}
    </div>
  );
}
