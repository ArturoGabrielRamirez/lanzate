"use client";

/**
 * ChatThreadView
 *
 * The main chat interface: messages list + quota counter + input.
 * Shown when the user is within quota and the conversation has not hit the soft cap.
 *
 * Uses `useNaviChat` internally for all streaming and state management.
 */

import { ChatInput } from '@/features/ai-assistant/components/ai-assistant-panel/chat-input';
import { ChatMessageList } from '@/features/ai-assistant/components/ai-assistant-panel/chat-message-list';
import { QuotaCounter } from '@/features/ai-assistant/components/ai-assistant-panel/quota-counter';
import type { ChatThreadViewProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';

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
          <Button
            variant="link"
            size="xs"
            onClick={onRestoreBubble}
            className="h-auto p-0 text-[10px] font-normal text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Restaurar sugerencias de burbuja
          </Button>
        </div>
      )}

      {/* Message input */}
      <ChatInput onSubmit={onSend} disabled={isInputDisabled} />
    </div>
  );
}
