"use client";

/**
 * ConversationFullView
 *
 * Shown when the active conversation has reached the 100-message soft cap.
 * Displays Lanzatito in the 'listo' state with an explanation and a button
 * to start a fresh conversation.
 */

import { useTranslations } from 'next-intl';

import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import type { ConversationFullViewProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';

export function ConversationFullView({ onStartNew }: ConversationFullViewProps) {
  const t = useTranslations('aiAssistant');

  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-4 p-6 text-center">
      <NaviMascot state="ready" size={80} />

      <div className="space-y-2">
        <Text size="xs" tone="foreground" weight="semibold">
          {t('conversationFull')}
        </Text>
        <Text size="caption">
          {t('conversationFullDescription')}
        </Text>
      </div>

      <Button variant="default" size="sm" onClick={onStartNew}>
        {t('startNewConversation')}
      </Button>
    </div>
  );
}
