import type * as React from 'react';

export interface DetailListProps {
  children: React.ReactNode;
  className?: string;
  /** Element of the list, `ul` by default. Pass `motion.ul` to animate it. */
  as?: React.ElementType;
  /** Props handed to the element (e.g. the `variants` of an animated list). */
  rootProps?: Record<string, unknown>;
}

export interface DetailListItemProps {
  /** Icon in a small tinted box before the title (a payment method, a type). */
  icon?: React.ReactNode;
  /** Solid main line. */
  title: React.ReactNode;
  /** Muted lines under the title (a date, a method, a reference). */
  description?: React.ReactNode;
  /** Badges next to the value. */
  badge?: React.ReactNode;
  /** Figure on the right. */
  value?: React.ReactNode;
  /** Muted notes under the figure (change given, surcharge). */
  valueNote?: React.ReactNode;
  /** Strikes the value, for something voided (muted by default, see `struckVariant`). */
  struck?: boolean;
  /** Color of a struck value: `muted` (default) or `destructive` (red, for a cancelled payment). */
  struckVariant?: 'muted' | 'destructive';
  /** Tooltip on the value (why it is struck: "Cancelado"). */
  valueTooltip?: string;
  /** Button or link at the end of the row. */
  action?: React.ReactNode;
  /** Full-width content under the row: buttons, a nested block (refunds), or the dialogs the row opens. */
  children?: React.ReactNode;
  /** Element of the item, `li` by default. Pass `motion.li` to animate it. */
  as?: React.ElementType;
  /** Props handed to the element (e.g. `variants`, `layout`). */
  rootProps?: Record<string, unknown>;
}
