import type * as React from 'react';

export interface TimelineCardProps {
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  defaultExpanded?: boolean;
  expandable?: boolean;
  divided?: boolean;
  className?: string;
  children: React.ReactNode;
}

export interface TimelineExpandToggleProps {
  ariaLabel?: string;
  ariaLabelExpanded?: string;
}
