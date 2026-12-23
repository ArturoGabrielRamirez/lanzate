import type { BadgeProps } from "@/features/global/types/badge.types";

import type { ReactNode } from "react";

export interface DetailSummaryBadge {
  label: string;
  variant: BadgeProps["variant"];
  tooltip?: string;
}

export interface DetailFigureProps {
  label: string;
  value: ReactNode;
  /** Small, muted part of the value: the decimals, the unit or the upper end of a range. */
  suffix?: ReactNode;
  /** Muted line under the value. */
  caption?: ReactNode;
}

export interface DetailMetaItem {
  icon: ReactNode;
  value: ReactNode;
  label?: ReactNode;
  /** Greys the value: the datum is not loaded ("Sin teléfono"). */
  muted?: boolean;
  /** Leaves the item out. */
  hidden?: boolean;
}

/** `null`, `undefined` and `false` are allowed so a builder can write `cond && item`. */
export type DetailMetaEntry = DetailMetaItem | null | undefined | false;

export interface DetailMetaListProps {
  items: DetailMetaEntry[];
}

export interface DetailSummaryCardProps {
  /** Left side of the strip of the IndustrialCard (what the card is: "Registro de venta"). */
  tag: ReactNode;
  /** Right side of the strip (a date, a code, the store). */
  rev?: ReactNode;
  title: string;
  /** Part of the title in the primary color ("#14"). */
  titleAccent?: string;
  subtitle?: ReactNode;
  /** Mono label with a border next to the subtitle ("Cliente", "Físico"). */
  chip?: string;
  badges?: DetailSummaryBadge[];
  /** From 0 to 3 figures, on the right. */
  figures?: DetailFigureProps[];
  meta?: DetailMetaEntry[];
  className?: string;
}
