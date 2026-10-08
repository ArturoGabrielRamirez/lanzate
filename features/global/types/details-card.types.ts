import type { ItemProps } from "@/features/global/types/item.types";

import type * as React from "react";


export type IconVariant = NonNullable<ItemProps["iconVariant"]>;

export interface DetailsCardProps {
  title: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  entityTitle: string;
  entitySubtitle?: string | null;
  metaLabel: string;
  metaValue: string;
  children: React.ReactNode;
  className?: string;
  subheaderSlot?: React.ReactNode;
}

export interface DetailsItemProps {
  icon: React.ReactNode;
  iconVariant?: IconVariant;
  label: string;
  value: React.ReactNode;
  viewDetailTooltip?: string;
  editTooltip?: string;
  className?: string;
  /**
   * Optional pre-wired edit trigger (e.g. an EditProductForm/EditBranchForm
   * with a styled Button trigger) rendered in place of the disabled edit
   * button. Lets callers open the relevant edit flow — at a specific step
   * when the underlying form is multi-step — directly from this row.
   */
  editTrigger?: React.ReactNode;
  /** Hides the edit button (and its disabled placeholder) entirely for rows with no edit action. */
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
