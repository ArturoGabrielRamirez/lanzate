'use client';

import { ChevronDown } from 'lucide-react';
import { Search } from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';
import { useTransition, type ReactNode } from 'react';

import { InputField } from '@/features/global/components/form';
import type { ExpiryUntrackedPanelProps } from '@/features/product-expiry/types';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/features/shadcn/components/ui/collapsible';
import { cn } from '@/features/shadcn/utils/cn';

interface Props extends ExpiryUntrackedPanelProps {
  children: ReactNode;
}

export function ExpiryUntrackedPanel({ count, children }: Props) {
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useQueryState(
    'uq',
    parseAsString.withDefault('').withOptions({ shallow: false, startTransition }),
  );

  if (count === 0) {
    return (
      <p data-testid="all-tracked-message" className="text-sm text-muted-foreground py-2">
        Todos los productos tienen seguimiento de vencimientos activado.
      </p>
    );
  }

  return (
    <Collapsible defaultOpen={false}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md border border-border px-3 py-2.5 text-sm font-medium hover:bg-muted/50 transition-colors">
        <span className="flex items-center gap-2">
          Sin seguimiento
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {count}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'size-4 text-muted-foreground transition-transform duration-200',
            'group-data-[state=open]:rotate-180',
          )}
        />
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="mt-2 rounded-md border border-border overflow-hidden">
          <div className="px-3 py-2 border-b border-border bg-muted/30">
            <InputField
              label="Buscar producto"
              ariaLabel="Buscar producto"
              hideLabel
              placeholder="Buscar por nombre…"
              value={search}
              inputMode="search"
              onChange={(e) => void setSearch(e.currentTarget.value || null)}
              startIcon={
                <Search
                  className={cn(
                    'h-4 w-4 text-muted-foreground transition-colors',
                    isPending && 'text-primary animate-pulse',
                  )}
                />
              }
            />
          </div>
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
