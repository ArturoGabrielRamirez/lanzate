import type { ReactNode } from "react";

export interface DetailPageLayoutProps {
  /** Full-width content rendered above the two-column grid (e.g. the DetailSummaryCard). */
  topSection?: ReactNode;
  /** Single card for the left column (wider, xl:1.4fr) — the entity's core data. */
  leftColumn: ReactNode;
  /** Stacked cards for the right column (narrower, xl:1.1fr) — visual/support content. */
  rightColumn: ReactNode;
  /** Full-width content rendered below the two-column grid. */
  bottomSection?: ReactNode;
  className?: string;
}
