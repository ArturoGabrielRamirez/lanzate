"use client";

/**
 * NaviChatCard — Inline Dashboard Chat Widget
 *
 * Lives as the third card in the stores grid. The article is always
 * `position: relative` so the absolutely-positioned chat panel always has
 * a stable containing block (prevents flicker on close).
 *
 * When expanded: an absolute overlay covers the card from top-0 and extends
 * to the viewport bottom. The collapsed surface stays in the DOM (visible
 * but covered) so the grid row height never changes.
 */


import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { ChatThreadView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/chat-thread-view';
import { ConversationFullView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-full-view';
import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import { MASCOT_NAME } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { useNaviBubble } from '@/features/ai-assistant/hooks/use-navi-bubble';
import { useNaviChat } from '@/features/ai-assistant/hooks/use-navi-chat';
import type { NaviChatCardProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { cn } from '@/features/shadcn/utils/cn';

export function NaviChatCard({
  index,
  storeId,
  storeSubdomain = '',
  userId,
  planType,
  animationDelay = 0.05,
  className,
}: NaviChatCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [panelHeight, setPanelHeight] = useState(400);
  const cardRef = useRef<HTMLElement>(null);

  const {
    messages,
    mascotState,
    isLoading,
    quotaStatus,
    sendMessage,
    startNewConversation,
    isConversationFull,
  } = useNaviChat({
    storeId,
    userId,
    planType,
  });

  const { neverShow: bubbleNeverShow, restoreMessages: restoreBubble } = useNaviBubble(isExpanded);

  useEffect(() => {
    if (!isExpanded) return;

    const updateHeight = () => {
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const available = window.innerHeight - rect.top - 8;
      setPanelHeight(Math.max(available, 280));
    };

    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [isExpanded]);

  function renderChatContent() {
    if (isConversationFull) {
      return <ConversationFullView onStartNew={startNewConversation} />;
    }
    return (
      <ChatThreadView
        messages={messages}
        isLoading={isLoading}
        quotaStatus={quotaStatus}
        onSend={sendMessage}
        storeSubdomain={storeSubdomain}
        bubbleDismissedForever={bubbleNeverShow}
        onRestoreBubble={restoreBubble}
      />
    );
  }

  return (
    <motion.article
      ref={cardRef}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: index * animationDelay }}
      // relative is ALWAYS set — the absolute panel needs a stable containing
      // block for the entire AnimatePresence exit animation duration
      className={cn("flex relative", className)}
    >
      {/*
       * Collapsed surface — always in the DOM to anchor the grid row height.
       * When expanded it's covered by the absolute panel above it.
       * pointer-events-none prevents accidental "open" clicks while covered.
       */}
      <BaseSurface
        className={cn(
          'w-full flex-1 flex flex-col gap-2 min-h-30 transition-colors',
          !isExpanded
            ? 'items-center justify-center cursor-pointer select-none'
            : 'items-center justify-center pointer-events-none opacity-0',
        )}
        grainy
        interactive={!isExpanded}
        onClick={!isExpanded ? () => setIsExpanded(true) : undefined}
        role={!isExpanded ? 'button' : undefined}
        aria-label={!isExpanded ? `Abrir ${MASCOT_NAME} — asistente IA` : undefined}
      >
        <NaviMascot state="ready" size={72} />
        <div className="flex flex-col items-center gap-0.5 text-center px-2">
          <span className="font-semibold text-sm text-foreground flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            {MASCOT_NAME}
          </span>
          <span className="text-xs text-muted-foreground leading-snug">
            Consultame lo que necesitás
          </span>
        </div>
      </BaseSurface>

      {/* Expanded chat panel — z-[50] on itself so stacking context on the
          article never needs to change (avoids reflow on close). */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            key="lanzatito-chat"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute top-0 left-0 w-full z-[50]"
            style={{ height: panelHeight }}
          >
            <BaseSurface className="w-full h-full flex flex-col overflow-hidden" grainy>
              {/* Header */}
              <div className="flex items-center gap-3 px-3 py-2.5 border-b border-border shrink-0">
                <NaviMascot state={mascotState} size={52} />
                <span className="font-semibold text-sm text-foreground flex-1 flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  {MASCOT_NAME}
                </span>
                <button
                  type="button"
                  onClick={startNewConversation}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
                  aria-label="Nueva conversación"
                  title="Nueva conversación"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
                  aria-label="Cerrar chat"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Chat content — ConversationFullView or ChatThreadView */}
              {renderChatContent()}
            </BaseSurface>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
