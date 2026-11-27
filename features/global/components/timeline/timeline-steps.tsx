import { Fragment } from 'react';

import { StatTile } from '@/features/global/components/stat-tile/stat-tile';
import type { TimelineStepsProps } from '@/features/global/types/timeline.types';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Body of an expanded timeline: the summary of the current state on the left and the steps as
 * square tiles in a row, joined by connectors (dashed next to a step that has not happened yet).
 */
export function TimelineSteps({ summary, steps }: TimelineStepsProps) {
  return (
    <div className="grid grid-cols-[160px_1fr] gap-3 p-3">
      <StatTile {...summary} align="center" mono={false} className={cn('justify-center', summary.className)} />
      <div className="flex items-stretch overflow-x-auto scrollbar-none">
        {steps.map(({ id, future, ...tile }, index) => {
          const previous = steps[index - 1];
          const dashed = future || previous?.future;
          return (
            <Fragment key={id}>
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={cn('my-auto h-px w-4 shrink-0', dashed ? 'border-t border-dashed border-border/40' : 'bg-border/60')}
                />
              )}
              <StatTile {...tile} align="center" mono={false} className={cn('min-w-28 flex-1 justify-center', tile.className)} />
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
