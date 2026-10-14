'use client';

import { LayoutGrid, LayoutList } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import type { ListLayoutToggleProps } from '@/features/global/types/list-layout.types';

export function ListLayoutToggle({
  layout,
  onLayoutChange,
  switchToGridLabel,
  switchToRowLabel,
}: ListLayoutToggleProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-9 w-9 shrink-0 p-0 rounded-[4px]"
      aria-label={layout === 'row' ? switchToGridLabel : switchToRowLabel}
      onClick={() => onLayoutChange(layout === 'row' ? 'grid' : 'row')}
    >
      {layout === 'row' ? (
        <LayoutList className="h-4 w-4" />
      ) : (
        <LayoutGrid className="h-4 w-4" />
      )}
    </Button>
  );
}
