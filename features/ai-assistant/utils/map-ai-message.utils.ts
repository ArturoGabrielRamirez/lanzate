import type { AiMessage } from '@prisma/client';

import type { ChatMessage } from '@/features/ai-assistant/types/ai-assistant.types';

export function mapAiMessageToChatMessage(msg: AiMessage): ChatMessage {
  return {
    id: msg.id,
    role: msg.role === 'USER' ? 'user' : 'assistant',
    content: msg.content,
  };
}
