"use client";

import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { AskNaviButton } from '@/features/guide/components/ask-navi-button';
import type { GuideItem as GuideItemType } from '@/features/guide/types/guide.types';
import { cn } from '@/features/shadcn/utils/cn';

interface GuideItemProps {
  item: GuideItemType;
}

export function GuideItem({ item }: GuideItemProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-border last:border-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium hover:bg-muted/40 transition-colors"
      >
        <span>{item.question}</span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
        <div className="px-4 pb-3 flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">{item.answer}</p>
          {item.naviQuestion && <AskNaviButton question={item.naviQuestion} />}
        </div>
      )}
    </div>
  );
}
