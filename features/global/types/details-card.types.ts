import type { ItemProps } from "@/features/global/types/item.types";
import type { StatTileProps } from "@/features/global/types/stat-tile.types";

import type * as React from "react";


export type IconVariant = NonNullable<ItemProps["iconVariant"]>;

export interface DetailsCardProps {
  title: string;
  badge?: React.ReactNode;
  /** Name of the entity with its meta figure on the right. Without `entityTitle` and `metaValue` the card has no such header (a DetailSummaryCard above already says it). */
  entityTitle?: string;
  entitySubtitle?: string | null;
  metaLabel?: string;
  metaValue?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Figures of the entity as a row of square tiles, above the timeline and the sections. */
  tiles?: StatTileProps[];
  subheaderSlot?: React.ReactNode;
  /** Full-width block at the bottom of the card, under a divider (a widget, a map). */
  footer?: React.ReactNode;
}

export interface DetailsItemProps {
  label: React.ReactNode;
  /** Muted line under the label, for a row that needs to say what it is for (a switch). */
  description?: React.ReactNode;
  value: React.ReactNode;
  /** Greys the figure: the datum is not loaded yet. */
  muted?: boolean;
  editTooltip?: string;
  className?: string;
  /**
   * Optional pre-wired edit trigger (e.g. an EditProductForm/EditBranchForm
   * with a styled Button trigger). Lets callers open the relevant edit flow — at a specific step
   * when the underlying form is multi-step — directly from this row. Without it the row has no
   * pencil.
   */
  editTrigger?: React.ReactNode;
  /** Hides the pencil even when there is an `editTrigger` (for example, when the user cannot edit). */
  hideEditButton?: boolean;
}

export interface DetailsSectionProps {
  title: string;
  first?: boolean;
  children: React.ReactNode;
}

export interface BadgeOverflowListProps {
  values: string[];
  max?: number;
}

export interface DetailsCardBadgesProps {
  children: React.ReactNode;
}

export interface EditTriggerTooltipProps {
  /** Text of the tooltip. */
  tip: string;
  /** The pencil that opens the edit flow. */
  children: React.ReactNode;
}
