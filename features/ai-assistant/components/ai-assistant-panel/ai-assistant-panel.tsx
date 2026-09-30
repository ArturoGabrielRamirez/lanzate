"use client";

/**
 * AiAssistantPanel — Main Floating Chat Panel Component
 *
 * Fixed-position floating UI. Follows the same z-index / responsive strategy
 * as `notification-bell`:
 * - Desktop (≥1024px): fixed card panel anchored bottom-right
 * - Mobile (<1024px):  bottom sheet Drawer
 *
 * Extra behaviours:
 * - Idle timer: after 2 min with the panel closed, mascot enters `dormido` state
 * - Wakes on hover: hovering the trigger resets the idle timer
 * - Proactive bubble: after 45s idle, a speech bubble with a contextual message
 *   appears above the trigger (dismissible and "no mostrar más" via localStorage)
 */


import { AnimatePresence, motion } from 'framer-motion';
import { History, RotateCcw, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { ChatThreadView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/chat-thread-view';
import { ConversationFullView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-full-view';
import { ConversationListView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-list-view';
import { ConversationReadView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-read-view';
import { QuotaExhaustedView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/quota-exhausted-view';
import { NaviBubble } from '@/features/ai-assistant/components/lanzatito-bubble/navi-bubble';
import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import { AI_PANEL_VARIANTS, IDLE_TIMEOUT_MS } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { useNaviBubble } from '@/features/ai-assistant/hooks/use-navi-bubble';
import { useNaviChat } from '@/features/ai-assistant/hooks/use-navi-chat';
import { useNaviPanel } from '@/features/ai-assistant/hooks/use-navi-panel';
import type { AiAssistantPanelProps, MascotState, PanelHeaderContentProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/features/shadcn/components/ui/drawer';
import { cn } from '@/features/shadcn/utils/cn';

/** View state for the panel: 'chat' is the default active thread. */
type PanelView = 'chat' | 'history' | 'conversation';

function PanelHeaderContent({ mascotState, title, hasMessages, onNewConversation, onHistory }: PanelHeaderContentProps) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 border-b border-border shrink-0">
      <NaviMascot state={mascotState} size={56} />
      <span className="font-semibold text-sm text-foreground flex-1">
        {title}
      </span>
      {onHistory && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onHistory}
          className="gap-1 text-xs text-muted-foreground hover:text-foreground px-2"
          aria-label="Ver historial de conversaciones"
          title="Historial"
        >
          <History className="h-3.5 w-3.5" />
          Historial
        </Button>
      )}
      {hasMessages && onNewConversation && (
        <button
          type="button"
          onClick={onNewConversation}
          className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
          aria-label="Nueva conversación"
          title="Nueva conversación"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function AiAssistantPanel({ storeId, userId, planType }: AiAssistantPanelProps) {
  const t = useTranslations('aiAssistant');
  const { isOpen, toggle, close } = useNaviPanel();
  const isMobile = useIsMobile();
  const pathname = usePathname();
  // On the dashboard, the embedded card is the entry point — suppress the floating trigger/bubble
  const isDashboard = /\/dashboard$/.test(pathname);

  const {
    messages,
    mascotState,
    isLoading,
    quotaStatus,
    sendMessage,
    startNewConversation,
    isConversationFull,
  } = useNaviChat({
    storeId: storeId ?? '',
    userId,
    planType,
  });

  // ── View state ────────────────────────────────────────────────────────────
  const [view, setView] = useState<PanelView>('chat');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  // ── Idle / dormido ────────────────────────────────────────────────────────
  const [isIdle, setIsIdle] = useState(false);

  useEffect(() => {
    setIsIdle(false);
    if (isOpen) return;

    const timer = setTimeout(() => setIsIdle(true), IDLE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const wakeUp = () => {
    if (isIdle) setIsIdle(false);
  };

  const displayState: MascotState = !isOpen && isIdle ? 'sleeping' : mascotState;

  // ── Proactive bubble ─────────────────────────────────────────────────────
  const {
    isVisible: bubbleVisible,
    message: bubbleMessage,
    neverShow: bubbleNeverShow,
    dismiss: dismissBubble,
    dismissForever,
    restoreMessages: restoreBubble,
  } = useNaviBubble(isOpen, pathname);

  // ── View logic ────────────────────────────────────────────────────────────
  const quotaExhausted = quotaStatus !== null && !quotaStatus.allowed;
  const panelTitle = t('title');

  function renderPanelContent() {
    // Guard checks always take precedence over view state
    if (quotaExhausted) return <QuotaExhaustedView />;
    if (isConversationFull) return <ConversationFullView onStartNew={startNewConversation} />;

    // History list view — shows all past conversations for the store
    if (view === 'history' && storeId) {
      return (
        <ConversationListView
          storeId={storeId}
          onSelectConversation={(id) => {
            setSelectedConversationId(id);
            setView('conversation');
          }}
          onBack={() => setView('chat')}
        />
      );
    }

    // Conversation read view — shows a single past conversation read-only
    if (view === 'conversation' && selectedConversationId) {
      return (
        <ConversationReadView
          conversationId={selectedConversationId}
          onBack={() => setView('history')}
        />
      );
    }

    // Default: active chat thread
    return (
      <ChatThreadView
        messages={messages}
        isLoading={isLoading}
        quotaStatus={quotaStatus}
        onSend={sendMessage}
        bubbleDismissedForever={bubbleNeverShow}
        onRestoreBubble={restoreBubble}
      />
    );
  }

  return (
    <>
      {/* Proactive speech bubble — hidden on dashboard (card is the entry point there) */}
      {!isDashboard && (
        <NaviBubble
          isVisible={bubbleVisible}
          message={bubbleMessage}
          onDismiss={dismissBubble}
          onDismissForever={dismissForever}
        />
      )}

      {/* ── Trigger button — hidden on dashboard ──────────────────────── */}
      {!isDashboard && <button
        type="button"
        onClick={() => { wakeUp(); toggle(); }}
        onMouseEnter={wakeUp}
        aria-label={isOpen ? t('closePanel') : t('title')}
        aria-expanded={isOpen}
        data-testid="ai-panel-trigger"
        className={cn(
          'fixed right-4 bottom-20 lg:bottom-6',
          'z-[100]',
          'rounded-full shadow-lg',
          'bg-background border border-border',
          'flex items-center justify-center',
          'w-16 h-16',
          'transition-shadow hover:shadow-xl',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        )}
      >
        {isOpen ? (
          <X className="h-5 w-5 text-foreground" aria-hidden="true" />
        ) : (
          <NaviMascot state={displayState} size={54} />
        )}
      </button>}

      {/* ── Desktop panel — hidden on dashboard (card is the entry point) ── */}
      {!isDashboard && (
        <div className="hidden lg:block">
          <AnimatePresence>
            {isOpen && (
              <motion.div
                key="ai-panel-desktop"
                variants={AI_PANEL_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className={cn(
                  'fixed right-4 bottom-24',
                  'z-[99]',
                  'w-[340px]',
                  'bg-background border border-border rounded-2xl shadow-2xl',
                  'flex flex-col',
                  'overflow-hidden',
                  'h-[480px] max-h-[80vh]',
                )}
                data-testid="ai-panel-desktop"
              >
                <PanelHeaderContent
                  mascotState={displayState}
                  title={panelTitle}
                  hasMessages
                  onNewConversation={startNewConversation}
                  onHistory={() => setView('history')}
                />
                {renderPanelContent()}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ── Mobile panel (Drawer) — hidden on dashboard ────────────────── */}
      {!isDashboard && (
        <div className="block lg:hidden">
          <Drawer open={isOpen && isMobile} onOpenChange={(open) => !open && close()}>
            <DrawerContent
              className="h-[70vh] flex flex-col"
              data-testid="ai-panel-mobile"
            >
              <DrawerHeader className="pb-0 shrink-0">
                <DrawerTitle className="sr-only">{panelTitle}</DrawerTitle>
                <PanelHeaderContent
                  mascotState={displayState}
                  title={panelTitle}
                  hasMessages
                  onNewConversation={startNewConversation}
                  onHistory={() => setView('history')}
                />
              </DrawerHeader>
              <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                {renderPanelContent()}
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      )}
    </>
  );
}
