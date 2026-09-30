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

import { ArrowLeft, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { loadConversationHistoryAction } from '@/features/ai-assistant/actions/load-conversation-history.action';
import { ChatMessageList } from '@/features/ai-assistant/components/ai-assistant-panel/chat-message-list';
import type {
  ChatMessage,
  ConversationReadViewProps,
} from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';

import type { AiMessage } from '@prisma/client';

// Maps a Prisma AiMessage to the ChatMessage format used by ChatMessageList.
function toChat(msg: AiMessage): ChatMessage {
  return {
    id: msg.id,
    role: msg.role === 'USER' ? 'user' : 'assistant',
    content: msg.content,
  };
}

export function ConversationReadView({ conversationId, onBack }: ConversationReadViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setErrorMessage(null);

      const result = await loadConversationHistoryAction({ conversationId });

      if (cancelled) return;

      if (result.hasError) {
        setErrorMessage(result.message);
      } else {
        setMessages(result.payload.messages.map(toChat));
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
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {!isLoading && errorMessage && (
        <div className="flex flex-1 items-center justify-center px-4">
          <p className="text-xs text-destructive text-center">{errorMessage}</p>
        </div>
      )}

      {/* Read-only message list — no onSend callback, so no input is shown */}
      {!isLoading && !errorMessage && (
        <ChatMessageList
          messages={messages}
          isLoading={false}
        />
      )}
    </div>
  );
}
