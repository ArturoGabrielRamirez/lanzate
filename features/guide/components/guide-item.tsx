"use client";

import { ArrowRight, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { AskNaviButton } from '@/features/guide/components/ask-navi-button';
import type { GuideItemProps } from '@/features/guide/types/guide.types';
import { cn } from '@/features/shadcn/utils/cn';

export function GuideItem({ item }: GuideItemProps) {
  const [open, setOpen] = useState(false);
  const params = useParams<{ subdomain: string }>();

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
          {item.links && item.links.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {item.links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href(params.subdomain)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary/80 border border-primary/30 hover:border-primary/60 rounded-full px-3 py-1 transition-colors"
                >
                  {link.label}
                  <ArrowRight className="size-3" />
                </Link>
              ))}
            </div>
          )}
          {item.naviQuestion && <AskNaviButton question={item.naviQuestion} />}
        </div>
      )}
    </div>
  );
}
