"use client";

import { X } from 'lucide-react';

interface NaviMismatchBannerProps {
  activeStoreName: string | undefined;
  mismatchStoreName: string;
  onSwitch: () => void;
  onDismiss: () => void;
}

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
      <button
        type="button"
        onClick={onSwitch}
        className="text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 font-medium underline underline-offset-2 whitespace-nowrap transition-colors"
      >
        Cambiar
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className="text-amber-500 hover:text-amber-700 dark:text-amber-600 dark:hover:text-amber-400 ml-0.5 transition-colors"
        aria-label="Ignorar"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
