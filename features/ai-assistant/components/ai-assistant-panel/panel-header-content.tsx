"use client";

import { History, RotateCcw } from 'lucide-react';

import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import type { PanelHeaderContentProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';

export function PanelHeaderContent({
  mascotState,
  title,
  hasMessages,
  onNewConversation,
  onHistory,
  storeSelector,
}: PanelHeaderContentProps & { storeSelector?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 border-b border-border shrink-0">
      <NaviMascot state={mascotState} size={56} />
      {storeSelector}
      <span className="font-semibold text-sm text-foreground flex-1">
        {title}
      </span>
      {onHistory && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onHistory}
          className="gap-1 text-xs text-muted-foreground hover:text-foreground px-2"
          aria-label="Ver historial de conversaciones"
          title="Historial"
        >
          <History className="h-3.5 w-3.5" />
          Historial
        </Button>
      )}
      {hasMessages && onNewConversation && (
        <button
          type="button"
          onClick={onNewConversation}
          className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
          aria-label="Nueva conversación"
          title="Nueva conversación"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
