import type { StatTileProps } from '@/features/global/types/stat-tile.types';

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

export interface TimelineStep extends StatTileProps {
  id: string;
  /** Has not happened yet: the connectors next to it are dashed. */
  future?: boolean;
}

export interface TimelineStepsProps {
  /** The status summary on the left (current state). */
  summary: StatTileProps;
  /** The steps, in order, joined by connectors. */
  steps: TimelineStep[];
}
