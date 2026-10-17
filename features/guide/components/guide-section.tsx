'use client';

import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { IndustrialCard } from '@/features/global/components/industrial-card';
import { GuideItem } from '@/features/guide/components/guide-item';
import type { GuideSectionProps } from '@/features/guide/types/guide.types';
import { cn } from '@/features/shadcn/utils/cn';

export function GuideSection({ section, open, onToggle }: GuideSectionProps) {
  const Icon = section.icon;
  const [openItemId, setOpenItemId] = useState<string | null>(null);

  function handleItemToggle(id: string) {
    setOpenItemId((prev) => (prev === id ? null : id));
  }

  return (
    <IndustrialCard tag={section.tag}>
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          'w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-muted/40 transition-colors',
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
            <p className="text-xs text-muted-foreground mt-0.5 truncate">{section.description}</p>
          )}
        </div>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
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
      )}
    </IndustrialCard>
  );
}
