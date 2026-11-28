import type { DetailPageLayoutProps } from "@/features/global/types/detail-page-layout.types";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Shared 2-column detail page shell: a wider left column for the entity's
 * core data card, a narrower right column of stacked support cards, and an
 * optional full-width section below the grid (e.g. a line-items table).
 */
export function DetailPageLayout({
  topSection,
  leftColumn,
  rightColumn,
  bottomSection,
  className,
}: DetailPageLayoutProps) {
  return (
    <div className={cn("flex flex-col gap-5 @container", className)}>
      {topSection}
      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1.1fr] gap-4 xl:gap-6">
        {leftColumn}
        <div className="flex flex-col gap-4 xl:gap-6 min-w-0">{rightColumn}</div>
      </div>
      {bottomSection}
    </div>
  );
}
