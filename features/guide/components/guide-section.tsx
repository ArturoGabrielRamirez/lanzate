'use client';

import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import { GuideItem } from '@/features/guide/components/guide-item';
import type { GuideSectionProps } from '@/features/guide/types/guide.types';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/features/shadcn/components/ui/collapsible';
import { cn } from '@/features/shadcn/utils/cn';

export function GuideSection({ section, open, onToggle }: GuideSectionProps) {
  const Icon = section.icon;
  const [openItemId, setOpenItemId] = useState<string | null>(null);

  function handleItemToggle(id: string) {
    setOpenItemId((prev) => (prev === id ? null : id));
  }

  return (
    <IndustrialCard tag={section.tag}>
      <Collapsible open={open} onOpenChange={onToggle}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className={cn(
              'h-auto w-full justify-start gap-3 rounded-none px-4 py-3 text-left whitespace-normal active:scale-100',
              open && 'border-b border-border',
            )}
          >
            <Icon className="size-4 shrink-0 text-muted-foreground" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">{section.title}</h2>
                {section.hasNaviCoverage && (
                  <span className="font-mono text-[10px] tracking-wide text-primary/70">
                    ✦ NAVI
                  </span>
                )}
              </div>
              {!open && (
                <Text size="caption" truncate className="mt-0.5">{section.description}</Text>
              )}
            </div>
            <ChevronDown
              className={cn(
                'size-4 shrink-0 text-primary transition-transform duration-200',
                open && 'rotate-180',
              )}
            />
          </Button>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div>
            {section.items.map((item) => (
              <GuideItem
                key={item.id}
                item={item}
                open={openItemId === item.id}
                onToggle={() => handleItemToggle(item.id)}
              />
            ))}
            {section.comingSoonNote && (
              <div className="px-4 py-2 border-t border-border">
                <p className="font-mono text-[10px] text-muted-foreground tracking-wide">
                  {section.comingSoonNote}
                </p>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </IndustrialCard>
  );
}
