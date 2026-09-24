"use client";

/**
 * ConversationFullView
 *
 * Shown when the active conversation has reached the 100-message soft cap.
 * Displays Lanzatito in the 'listo' state with an explanation and a button
 * to start a fresh conversation.
 */

import { useTranslations } from 'next-intl';

import { LanzatitoMascot } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-mascot';
import type { ConversationFullViewProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';

export function ConversationFullView({ onStartNew }: ConversationFullViewProps) {
  const t = useTranslations('aiAssistant');

  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-4 p-6 text-center">
      <LanzatitoMascot state="listo" size={80} />

      <div className="space-y-2">
        <p className="font-semibold text-sm text-foreground">
          {t('conversationFull')}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('conversationFullDescription')}
        </p>
      </div>

      <Button variant="default" size="sm" onClick={onStartNew}>
        {t('startNewConversation')}
      </Button>
    </div>
  );
}
