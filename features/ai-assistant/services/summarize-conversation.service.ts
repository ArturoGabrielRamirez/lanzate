/**
 * Summarize Conversation Service
 *
 * Generates a compact single-turn context summary for a conversation history
 * slice. Called when totalCount exceeds SUMMARIZE_THRESHOLD to keep older
 * exchanges accessible within the context window.
 *
 * Uses gemini-2.0-flash-lite (hardcoded — intentionally NOT the env-var model)
 * to keep summarization cost separate from the main chat model.
 *
 * @param params.messages - The conversation history slice to summarize
 * @returns A concise Spanish-language summary string
 */
import { google } from '@ai-sdk/google';
import { generateText } from 'ai';

import type { SummarizeConversationParams } from '@/features/ai-assistant/types/ai-assistant.types';

export async function summarizeConversationService(
  { messages }: SummarizeConversationParams
): Promise<string> {
  // Build the conversation text to summarize
  const conversationText = messages
    .filter((msg) => msg.role === 'USER' || msg.role === 'ASSISTANT')
    .map((msg) => {
      const label = msg.role === 'USER' ? 'Usuario' : 'Asistente';
      return `${label}: ${msg.content}`;
    })
    .join('\n');

  const result = await generateText({
    model: google('gemini-2.0-flash-lite'),
    maxOutputTokens: 300,
    system: [
      'Sos un asistente que genera resúmenes compactos de conversaciones.',
      'Tu tarea es producir un resumen de una sola respuesta en español que preserve:',
      '- Los hechos clave: qué preguntó el usuario y qué hizo el asistente',
      '- Nombres de productos creados, editados o consultados',
      '- Decisiones tomadas y tareas pendientes',
      'El resumen debe ser conciso (máximo 3-4 oraciones) y escrito como si fuera',
      'una nota de contexto para continuar la conversación.',
    ].join(' '),
    messages: [
      {
        role: 'user',
        content: `Por favor resumí la siguiente conversación:\n\n${conversationText}`,
      },
    ],
  });

  return result.text;
}
