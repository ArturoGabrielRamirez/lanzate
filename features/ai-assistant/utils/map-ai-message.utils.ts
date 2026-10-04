import type { ChatMessage } from '@/features/ai-assistant/types/ai-assistant.types';

import type { AiMessage } from '@prisma/client';


export function mapAiMessageToChatMessage(msg: AiMessage): ChatMessage {
  return {
    id: msg.id,
    role: msg.role === 'USER' ? 'user' : 'assistant',
    content: msg.content,
  };
}
