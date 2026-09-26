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

import { useEffect, useState } from 'react';

import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';

import { LanzatitoBubble } from '@/features/ai-assistant/components/lanzatito-bubble/lanzatito-bubble';
import { ChatThreadView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/chat-thread-view';
import { ConversationFullView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-full-view';
import { QuotaExhaustedView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/quota-exhausted-view';
import { LanzatitoMascot } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-mascot';
import { useLanzatitoBubble } from '@/features/ai-assistant/hooks/use-lanzatito-bubble';
import { useLanzatitoChat } from '@/features/ai-assistant/hooks/use-lanzatito-chat';
import { useLanzatitoPanel } from '@/features/ai-assistant/hooks/use-lanzatito-panel';
import type { AiAssistantPanelProps, MascotState } from '@/features/ai-assistant/types/ai-assistant.types';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/features/shadcn/components/ui/drawer';
import { cn } from '@/features/shadcn/utils/cn';

const IDLE_TIMEOUT_MS = 2 * 60 * 1000; // 2 minutes

const panelVariants = {
  hidden: { opacity: 0, scale: 0.92, y: 16 },
  visible: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.92, y: 16 },
};

interface PanelHeaderContentProps {
  mascotState: MascotState;
  title: string;
  hasMessages?: boolean;
  onNewConversation?: () => void;
}

function PanelHeaderContent({ mascotState, title, hasMessages, onNewConversation }: PanelHeaderContentProps) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 border-b border-border shrink-0">
      <LanzatitoMascot state={mascotState} size={56} />
      <span className="font-semibold text-sm text-foreground flex-1">
        {title}
      </span>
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
  const { isOpen, toggle, close } = useLanzatitoPanel();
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
  } = useLanzatitoChat({
    storeId: storeId ?? '',
    userId,
    planType,
  });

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
  } = useLanzatitoBubble(isOpen);

  // ── View logic ────────────────────────────────────────────────────────────
  const quotaExhausted = quotaStatus !== null && !quotaStatus.allowed;
  const conversationFull = false;
  const panelTitle = t('title');

  function renderPanelContent() {
    if (quotaExhausted) return <QuotaExhaustedView />;
    if (conversationFull) return <ConversationFullView onStartNew={startNewConversation} />;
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
        <LanzatitoBubble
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
          <LanzatitoMascot state={displayState} size={54} />
        )}
      </button>}

      {/* ── Desktop panel — hidden on dashboard (card is the entry point) ── */}
      {!isDashboard && (
        <div className="hidden lg:block">
          <AnimatePresence>
            {isOpen && (
              <motion.div
                key="ai-panel-desktop"
                variants={panelVariants}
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
                  hasMessages={messages.length > 0}
                  onNewConversation={startNewConversation}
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
                  hasMessages={messages.length > 0}
                  onNewConversation={startNewConversation}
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
