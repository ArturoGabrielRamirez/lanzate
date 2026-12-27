"use client";

import { ArrowRight, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { AskNaviButton } from '@/features/guide/components/ask-navi-button';
import type { GuideItemProps } from '@/features/guide/types/guide.types';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/features/shadcn/components/ui/collapsible';
import { cn } from '@/features/shadcn/utils/cn';

export function GuideItem({ item, open, onToggle }: GuideItemProps) {
  const params = useParams<{ subdomain: string }>();

  return (
    <Collapsible open={open} onOpenChange={onToggle} className="border-b border-border last:border-0">
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto w-full justify-between gap-3 rounded-none px-4 py-3 text-left text-sm font-medium whitespace-normal active:scale-100"
        >
          <span>{item.question}</span>
          <ChevronDown
            className={cn(
              'size-4 shrink-0 text-muted-foreground transition-transform duration-200',
              open && 'rotate-180',
            )}
          />
        </Button>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="px-4 pb-3 flex flex-col gap-2">
          <Text size="xs">{item.answer}</Text>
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
      </CollapsibleContent>
    </Collapsible>
  );
}
