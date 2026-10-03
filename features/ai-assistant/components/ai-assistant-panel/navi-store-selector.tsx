"use client";

import { ChevronDown } from 'lucide-react';

import type { NaviStoreOption } from '@/features/ai-assistant/types/ai-assistant.types';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/features/shadcn/components/ui/popover';
import { cn } from '@/features/shadcn/utils/cn';

interface NaviStoreSelectorProps {
  stores: NaviStoreOption[];
  activeStore: NaviStoreOption | undefined;
  activeStoreId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (storeId: string) => void;
}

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
        <button
          type="button"
          className="flex items-center gap-1 max-w-[100px] px-2 py-1 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors truncate"
          title={activeStore?.name ?? ''}
        >
          <span className="truncate">{activeStore?.name ?? '...'}</span>
          <ChevronDown className="h-3 w-3 shrink-0" />
        </button>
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
