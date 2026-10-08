'use client';

import { ChevronDown } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import { useBaseCardContext } from '@/features/global/hooks/use-base-card-context';
import type { TimelineExpandToggleProps } from '@/features/global/types/timeline.types';
import { cn } from '@/features/shadcn/utils/cn';

export function TimelineExpandToggle({ ariaLabel, ariaLabelExpanded }: TimelineExpandToggleProps) {
  const { expanded, onToggleExpand } = useBaseCardContext();

  return (
    <Button
      variant="outline"
      size="icon-xs"
      onClick={onToggleExpand}
      aria-label={expanded ? ariaLabelExpanded : ariaLabel}
    >
      <ChevronDown
        className={cn('h-3.5 w-3.5 transition-transform duration-300', expanded && 'rotate-180')}
      />
    </Button>
  );
}
