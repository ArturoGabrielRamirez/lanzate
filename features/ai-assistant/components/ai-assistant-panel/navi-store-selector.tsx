"use client";

import { ChevronDown } from 'lucide-react';

import type { NaviStoreSelectorProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/features/shadcn/components/ui/popover';
import { cn } from '@/features/shadcn/utils/cn';

export function NaviStoreSelector({
  stores,
  activeStore,
  activeStoreId,
  open,
  onOpenChange,
  onSelect,
}: NaviStoreSelectorProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          title={activeStore?.name ?? ''}
          className="max-w-[100px] truncate text-muted-foreground! hover:text-foreground!"
        >
          <span className="truncate">{activeStore?.name ?? '...'}</span>
          <ChevronDown className="h-3 w-3 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 p-1">
        <div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto">
          {stores.map((store) => (
            <button
              key={store.id}
              type="button"
              onClick={() => onSelect(store.id)}
              className={cn(
                'flex flex-col items-start w-full px-2 py-1.5 rounded-md text-xs transition-colors text-left',
                store.id === activeStoreId
                  ? 'bg-muted text-foreground font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              )}
            >
              <span className="truncate">{store.name}</span>
              {store.role === 'EMPLOYEE' && (
                <span className="text-[10px] text-muted-foreground">(empleado)</span>
              )}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
