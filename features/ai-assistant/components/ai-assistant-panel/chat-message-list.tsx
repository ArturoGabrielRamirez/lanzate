"use client";

/**
 * ChatMessageList Component
 *
 * Renders a scrollable list of chat messages from the Vercel AI SDK `useChat` hook.
 *
 * Layout:
 * - User messages: right-aligned bubble using the design system's primary palette
 * - Assistant messages: left-aligned, plain text with line-break support
 * - Streaming: blinking cursor appended at the end of the last assistant message
 *   while `isLoading` is true
 * - Artifact: when an assistant message has `artifact.type === 'product_card'`,
 *   a ProductCardArtifact is rendered below the text bubble with a slide-up entry
 *   animation (via Framer Motion inside ProductCardArtifact).
 *
 * Auto-scrolls to the bottom when new messages arrive.
 */

import { useEffect, useRef } from 'react';

import { ProductCardArtifact } from '@/features/ai-assistant/components/ai-assistant-panel/product-card-artifact';
import type { ChatMessageListProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { cn } from '@/features/shadcn/utils/cn';

export function ChatMessageList({ messages, isLoading }: ChatMessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the latest message whenever the message list updates
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <p className="text-sm text-muted-foreground text-center">
          {'¡Hola! Soy Lanzatito. ¿En qué te puedo ayudar?'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
      {messages.map((message, index) => {
        const isUser = message.role === 'user';
        const isLastAssistant =
          !isUser && index === messages.length - 1;

        // Extract text content from the message
        // AI SDK v6 messages can have content as string or parts array
        const textContent = typeof message.content === 'string'
          ? message.content
          : '';

        return (
          <div key={message.id} className="flex flex-col">
            {/* Message bubble */}
            <div
              className={cn(
                'flex',
                isUser ? 'justify-end' : 'justify-start',
              )}
            >
              <div
                className={cn(
                  'max-w-[80%] rounded-2xl px-3 py-2 text-sm break-words',
                  isUser
                    ? 'bg-primary text-primary-foreground rounded-br-sm'
                    : 'bg-muted text-foreground rounded-bl-sm',
                )}
              >
                {/* Render text with line-break support */}
                {textContent.split('\n').map((line, lineIndex) => (
                  <span key={lineIndex}>
                    {line}
                    {lineIndex < textContent.split('\n').length - 1 && <br />}
                  </span>
                ))}

                {/* Blinking cursor at the end of the last assistant message while streaming */}
                {isLastAssistant && isLoading && (
                  <span
                    className="inline-block w-0.5 h-3.5 bg-current ml-0.5 align-middle animate-pulse"
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>

            {/* Product card artifact — rendered below the assistant text bubble */}
            {!isUser && message.artifact?.type === 'product_card' && (
              <div className="mt-1 px-1">
                <ProductCardArtifact product={message.artifact.product} />
              </div>
            )}
          </div>
        );
      })}

      {/* Invisible anchor element to scroll into view on new messages */}
      <div ref={bottomRef} />
    </div>
  );
}
