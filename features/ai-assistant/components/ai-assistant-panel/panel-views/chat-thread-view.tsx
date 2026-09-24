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
}

export function ChatThreadView({
  messages,
  isLoading,
  quotaStatus,
  onSend,
}: ChatThreadViewProps) {
  const isInputDisabled = isLoading || (quotaStatus !== null && !quotaStatus.allowed);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Scrollable message list */}
      <ChatMessageList messages={messages} isLoading={isLoading} />

      {/* Quota remaining counter */}
      <QuotaCounter quotaStatus={quotaStatus} />

      {/* Message input */}
      <ChatInput onSubmit={onSend} disabled={isInputDisabled} />
    </div>
  );
}
