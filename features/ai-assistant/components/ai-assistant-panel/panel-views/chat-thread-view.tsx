"use client";

/**
 * ChatThreadView
 *
 * The main chat interface: messages list + quota counter + input.
 * Shown when the user is within quota and the conversation has not hit the soft cap.
 *
 * Uses `useLanzatitoChat` internally for all streaming and state management.
 */

import { ChatInput } from '@/features/ai-assistant/components/ai-assistant-panel/chat-input';
import { ChatMessageList } from '@/features/ai-assistant/components/ai-assistant-panel/chat-message-list';
import { QuotaCounter } from '@/features/ai-assistant/components/ai-assistant-panel/quota-counter';
import type { QuotaStatus, ChatMessage } from '@/features/ai-assistant/types/ai-assistant.types';

interface ChatThreadViewProps {
  messages: ChatMessage[];
  isLoading: boolean;
  quotaStatus: QuotaStatus | null;
  onSend: (text: string) => void;
  storeSubdomain?: string;
  bubbleDismissedForever?: boolean;
  onRestoreBubble?: () => void;
}

export function ChatThreadView({
  messages,
  isLoading,
  quotaStatus,
  onSend,
  storeSubdomain,
  bubbleDismissedForever,
  onRestoreBubble,
}: ChatThreadViewProps) {
  const isInputDisabled = isLoading || (quotaStatus !== null && !quotaStatus.allowed);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Scrollable message list */}
      <ChatMessageList messages={messages} isLoading={isLoading} onSend={onSend} storeSubdomain={storeSubdomain} />

      {/* Quota remaining counter */}
      <QuotaCounter quotaStatus={quotaStatus} />

      {/* Restore bubble link — only when user dismissed it forever */}
      {bubbleDismissedForever && onRestoreBubble && (
        <div className="px-3 pb-1 flex justify-end">
          <button
            type="button"
            onClick={onRestoreBubble}
            className="text-[10px] text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
          >
            Restaurar sugerencias de burbuja
          </button>
        </div>
      )}

      {/* Message input */}
      <ChatInput onSubmit={onSend} disabled={isInputDisabled} />
    </div>
  );
}
