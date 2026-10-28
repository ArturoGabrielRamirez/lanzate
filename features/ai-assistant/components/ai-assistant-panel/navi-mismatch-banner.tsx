"use client";

import { X } from 'lucide-react';

import type { NaviMismatchBannerProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';

export function NaviMismatchBanner({
  activeStoreName,
  mismatchStoreName,
  onSwitch,
  onDismiss,
}: NaviMismatchBannerProps) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-amber-50/80 dark:bg-amber-950/20 border-b border-amber-200/70 dark:border-amber-800/40 text-xs shrink-0">
      <span className="text-amber-700 dark:text-amber-400 flex-1 leading-snug">
        Navi está en <strong>{activeStoreName}</strong>, estás viendo <strong>{mismatchStoreName}</strong>
      </span>
      <Button
        variant="link"
        size="xs"
        onClick={onSwitch}
        className="h-auto p-0 font-medium whitespace-nowrap text-amber-700 underline underline-offset-2 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-200"
      >
        Cambiar
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={onDismiss}
        aria-label="Ignorar"
        className="ml-0.5 text-amber-500! hover:text-amber-700! dark:text-amber-600! dark:hover:text-amber-400!"
      >
        <X className="h-3 w-3" />
      </Button>
    </div>
  );
}
