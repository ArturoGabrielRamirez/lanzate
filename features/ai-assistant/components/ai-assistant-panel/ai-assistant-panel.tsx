"use client";

/**
 * AiAssistantPanel — Main Floating Chat Panel Component
 *
 * A fixed-position floating UI element available on all authenticated admin pages.
 * Follows the same z-index layering and responsive strategy as `notification-bell`:
 * - Desktop: fixed card panel (320–380 px) anchored bottom-right above the trigger
 * - Mobile: bottom sheet Drawer (full-width, slides up from bottom)
 *
 * Panel states:
 * 1. chat-thread: normal messaging with streaming response
 * 2. quota-exhausted: user has used all monthly messages
 * 3. conversation-full: conversation hit the 100-message soft cap
 *
 * The trigger button displays the Lanzatito mascot in its current state when the
 * panel is closed, and a Lucide `X` close icon when the panel is open.
 */

import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ChatThreadView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/chat-thread-view';
import { ConversationFullView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-full-view';
import { QuotaExhaustedView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/quota-exhausted-view';
import { LanzatitoMascot } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-mascot';
import { useLanzatitoChat } from '@/features/ai-assistant/hooks/use-lanzatito-chat';
import { useLanzatitoPanel } from '@/features/ai-assistant/hooks/use-lanzatito-panel';
import type { AiAssistantPanelProps, MascotState } from '@/features/ai-assistant/types/ai-assistant.types';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/features/shadcn/components/ui/drawer';
import { cn } from '@/features/shadcn/utils/cn';

// Framer Motion variants for the desktop panel slide-in/out animation
const panelVariants = {
  hidden: { opacity: 0, scale: 0.92, y: 16 },
  visible: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.92, y: 16 },
};

// ---------------------------------------------------------------------------
// PanelHeaderContent — defined at module scope (not inside render) so React
// does not re-create the component reference on every render, which would
// cause the child's state to reset.
// ---------------------------------------------------------------------------

interface PanelHeaderContentProps {
  mascotState: MascotState;
  title: string;
}

function PanelHeaderContent({ mascotState, title }: PanelHeaderContentProps) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-border shrink-0">
      <LanzatitoMascot state={mascotState} size={40} />
      <span className="font-semibold text-sm text-foreground flex-1">
        {title}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// AiAssistantPanel — main export
// ---------------------------------------------------------------------------

export function AiAssistantPanel({ storeId, userId, planType }: AiAssistantPanelProps) {
  const t = useTranslations('aiAssistant');
  const { isOpen, toggle, close } = useLanzatitoPanel();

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

  // Determine which view to show based on quota status
  const quotaExhausted = quotaStatus !== null && !quotaStatus.allowed;

  // Conversation full — detected when soft-cap is hit by the route handler (422 response).
  // This flag is updated in a future iteration when the hook detects the 422 error code.
  const conversationFull = false;

  const panelTitle = t('title');

  function renderPanelContent() {
    if (quotaExhausted) {
      return <QuotaExhaustedView />;
    }

    if (conversationFull) {
      return <ConversationFullView onStartNew={startNewConversation} />;
    }

    return (
      <ChatThreadView
        messages={messages}
        isLoading={isLoading}
        quotaStatus={quotaStatus}
        onSend={sendMessage}
      />
    );
  }

  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* Trigger button — fixed bottom-right; above the mobile bottom nav   */}
      {/* z-[100] keeps it above the bottom nav (z-50) and cookie banner     */}
      {/* but below full-screen dialogs (z-[200]+)                           */}
      {/* ------------------------------------------------------------------ */}
      <button
        type="button"
        onClick={toggle}
        aria-label={isOpen ? t('closePanel') : t('title')}
        aria-expanded={isOpen}
        data-testid="ai-panel-trigger"
        className={cn(
          'fixed right-4 bottom-20 md:bottom-6',
          'z-[100]',
          'rounded-full shadow-lg',
          'bg-background border border-border',
          'flex items-center justify-center',
          'w-12 h-12',
          'transition-shadow hover:shadow-xl',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        )}
      >
        {isOpen ? (
          <X className="h-5 w-5 text-foreground" aria-hidden="true" />
        ) : (
          <LanzatitoMascot state={mascotState} size={36} />
        )}
      </button>

      {/* ------------------------------------------------------------------ */}
      {/* Desktop panel — hidden on mobile; fixed card bottom-right           */}
      {/* ------------------------------------------------------------------ */}
      <div className="hidden md:block">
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
              <PanelHeaderContent mascotState={mascotState} title={panelTitle} />
              {renderPanelContent()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Mobile panel — bottom Drawer (hidden on desktop)                    */}
      {/* ------------------------------------------------------------------ */}
      <div className="block md:hidden">
        <Drawer open={isOpen} onOpenChange={(open) => !open && close()}>
          <DrawerContent
            className="h-[70vh] flex flex-col"
            data-testid="ai-panel-mobile"
          >
            <DrawerHeader className="pb-0 shrink-0">
              <DrawerTitle className="sr-only">{panelTitle}</DrawerTitle>
              <PanelHeaderContent mascotState={mascotState} title={panelTitle} />
            </DrawerHeader>
            <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
              {renderPanelContent()}
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </>
  );
}
