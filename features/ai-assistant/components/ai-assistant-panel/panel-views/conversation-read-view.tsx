"use client";

/**
 * ConversationReadView
 *
 * Renders a past conversation in read-only mode.
 * Loads messages on mount via `loadConversationHistoryAction` (the server action —
 * NOT the data function directly, which is server-only and cannot be called from
 * a client component).
 *
 * Maps AiMessage roles to ChatMessage roles before passing to ChatMessageList:
 *   role: 'USER'      → 'user'
 *   role: 'ASSISTANT' → 'assistant'
 *
 * Shows a loading spinner while fetching and an inline error on failure.
 * No ChatInput is rendered — this view is strictly read-only.
 */

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { loadConversationHistoryAction } from '@/features/ai-assistant/actions/load-conversation-history.action';
import { ChatMessageList } from '@/features/ai-assistant/components/ai-assistant-panel/chat-message-list';
import type { ChatMessage, ConversationReadViewProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { mapAiMessageToChatMessage } from '@/features/ai-assistant/utils';
import { Button } from '@/features/global/components/button/button';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { Text } from '@/features/global/components/typography/text/text';

export function ConversationReadView({ conversationId, onBack }: ConversationReadViewProps) {
  const t = useTranslations('aiAssistant');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setHasError(false);

      const result = await loadConversationHistoryAction({ conversationId });

      if (cancelled) return;

      if (result.hasError) {
        setHasError(true);
      } else {
        setMessages(result.payload!.messages.map(mapAiMessageToChatMessage));
      }

      setIsLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Header with back button */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border shrink-0">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver
        </Button>
        <span className="text-xs font-medium text-muted-foreground flex-1 text-center pr-8">
          Conversación
        </span>
      </div>

      {/* Content area */}
      {isLoading && (
        <div className="flex flex-1 items-center justify-center">
          <Spinner size="md" className="text-muted-foreground" />
        </div>
      )}

      {!isLoading && hasError && (
        <div className="flex flex-1 items-center justify-center px-4">
          <Text size="caption" tone="destructive" align="center">{t('history.loadError')}</Text>
        </div>
      )}

      {/* Read-only message list — no onSend callback, so no input is shown */}
      {!isLoading && !hasError && (
        <ChatMessageList
          messages={messages}
          isLoading={false}
        />
      )}
    </div>
  );
}
