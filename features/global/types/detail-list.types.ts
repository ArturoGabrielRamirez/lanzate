import type * as React from 'react';

export interface DetailListProps {
  children: React.ReactNode;
  className?: string;
}

export interface DetailListItemProps {
  /** Solid main line. */
  title: React.ReactNode;
  /** Muted line under the title (a date, a method). */
  description?: React.ReactNode;
  /** Badges next to the value. */
  badge?: React.ReactNode;
  /** Figure on the right. */
  value?: React.ReactNode;
  /** Mutes and strikes the value, for something voided. */
  struck?: boolean;
  /** Button or link at the end of the row. */
  action?: React.ReactNode;
}
