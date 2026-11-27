"use client";

/**
 * ChatMessageList Component
 *
 * Renders a scrollable list of chat messages from the Vercel AI SDK `useChat` hook.
 *
 * Layout:
 * - Empty state: mascot + welcome text + 4 suggestion chips that send on click
 * - User messages: right-aligned bubble using the design system's primary palette
 * - Assistant messages: left-aligned, rendered with react-markdown (bold, lists, code, links)
 * - Streaming: blinking cursor appended after the last assistant message while loading
 * - Artifact: when an assistant message has `artifact.type === 'product_card'`,
 *   a ProductCardArtifact is rendered below the text bubble with a slide-up entry
 *   animation (via Framer Motion inside ProductCardArtifact).
 *
 * Auto-scrolls to the bottom when new messages arrive.
 */

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { ProductCardArtifact } from '@/features/ai-assistant/components/ai-assistant-panel/product-card-artifact';
import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot';
import { SUGGESTION_CHIP_KEYS } from '@/features/ai-assistant/constants/ai-assistant.constants';
import type { ChatMessageListProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { cn } from '@/features/shadcn/utils/cn';

export function ChatMessageList({ messages, isLoading, onSend, storeSubdomain }: ChatMessageListProps) {
  const t = useTranslations('aiAssistant.emptyState');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 gap-3 overflow-y-auto">
        <NaviMascot state="ready" size={72} />
        <div className="flex flex-col items-center gap-0.5">
          <Text size="xs" tone="foreground" weight="semibold" align="center">{t('greeting')}</Text>
          <Text size="caption" align="center">{t('subtitle')}</Text>
        </div>
        {onSend && (
          <div className="w-full flex flex-col gap-2">
            {SUGGESTION_CHIP_KEYS.map((key) => (
              <Button
                key={key}
                type="button"
                variant="row"
                size="row"
                onClick={() => onSend(t(`suggestions.${key}`))}
              >
                {t(`suggestions.${key}`)}
              </Button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
      {messages.map((message, index) => {
        const isUser = message.role === 'user';
        const isLastAssistant = !isUser && index === messages.length - 1;

        const textContent = typeof message.content === 'string'
          ? message.content
          : '';

        return (
          <div key={message.id} className="flex flex-col">
            {/* Message bubble */}
            <div className={cn('flex', isUser ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[80%] rounded-2xl px-3 py-2 text-sm break-words',
                  isUser
                    ? 'bg-primary text-primary-foreground rounded-br-sm'
                    : 'bg-muted text-foreground rounded-bl-sm',
                )}
              >
                {isUser ? (
                  textContent.split('\n').map((line, lineIndex) => (
                    <span key={lineIndex}>
                      {line}
                      {lineIndex < textContent.split('\n').length - 1 && <br />}
                    </span>
                  ))
                ) : (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      p: ({ children }) => <Text size="inherit" tone="inherit" leading="relaxed" className="mb-1 last:mb-0">{children}</Text>,
                      strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                      em: ({ children }) => <em className="italic">{children}</em>,
                      ul: ({ children }) => <ul className="list-disc list-inside space-y-0.5 my-1 pl-1">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal list-inside space-y-0.5 my-1 pl-1">{children}</ol>,
                      li: ({ children }) => <li className="leading-snug">{children}</li>,
                      h1: ({ children }) => <h1 className="font-semibold text-sm mt-1.5 mb-0.5 first:mt-0">{children}</h1>,
                      h2: ({ children }) => <h2 className="font-semibold text-sm mt-1.5 mb-0.5 first:mt-0">{children}</h2>,
                      h3: ({ children }) => <h3 className="font-[500] text-sm mt-1 mb-0.5 first:mt-0">{children}</h3>,
                      code: ({ children, className: codeClass }) => {
                        const isBlock = Boolean(codeClass?.includes('language-'));
                        return isBlock
                          ? <pre className="bg-black/20 rounded p-2 my-1 text-xs overflow-x-auto"><code>{children}</code></pre>
                          : <code className="bg-black/20 rounded px-1 py-0.5 text-xs font-mono">{children}</code>;
                      },
                      a: ({ href, children }) => (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="underline text-primary hover:opacity-80">
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {textContent}
                  </ReactMarkdown>
                )}

                {/* Blinking cursor while streaming */}
                {isLastAssistant && isLoading && (
                  <span
                    className="inline-block w-0.5 h-3.5 bg-current ml-0.5 align-middle animate-pulse"
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>

            {/* Product card artifact */}
            {!isUser && message.artifact?.type === 'product_card' && (
              <div className="mt-1 px-1">
                <ProductCardArtifact
                  product={message.artifact.product}
                  storeSubdomain={storeSubdomain}
                />
              </div>
            )}
          </div>
        );
      })}

      <div ref={bottomRef} />
    </div>
  );
}
