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
import { X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

import { NaviMismatchBanner } from '@/features/ai-assistant/components/ai-assistant-panel/navi-mismatch-banner';
import { NaviStoreSelector } from '@/features/ai-assistant/components/ai-assistant-panel/navi-store-selector';
import { PanelHeaderContent } from '@/features/ai-assistant/components/ai-assistant-panel/panel-header-content';
import { PanelViewLoading } from '@/features/ai-assistant/components/ai-assistant-panel/panel-view-loading';
import { NaviBubble } from '@/features/ai-assistant/components/lanzatito-bubble/navi-bubble';
import { NaviStorePicker } from '@/features/ai-assistant/components/lanzatito-chat-card/navi-store-picker';
import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import { AI_PANEL_VARIANTS, IDLE_TIMEOUT_MS } from '@/features/ai-assistant/constants';
import { useNaviBubble } from '@/features/ai-assistant/hooks/use-navi-bubble';
import { useNaviChat } from '@/features/ai-assistant/hooks/use-navi-chat';
import { useNaviMismatch } from '@/features/ai-assistant/hooks/use-navi-mismatch';
import { useNaviPanel } from '@/features/ai-assistant/hooks/use-navi-panel';
import { useNaviStores } from '@/features/ai-assistant/hooks/use-navi-stores';
import type { AiAssistantPanelProps, MascotState, PanelView } from '@/features/ai-assistant/types/ai-assistant.types';
import { readChosenNaviStoreId, saveChosenNaviStoreId } from '@/features/ai-assistant/utils/navi-store-choice.utils';
import {
  loadChatThreadView,
  loadConversationFullView,
  loadConversationListView,
  loadConversationReadView,
  loadQuotaExhaustedView,
  preloadNaviPanel,
} from '@/features/ai-assistant/utils/preload-navi-panel.utils';
import { useIsModalOpen } from '@/features/global/hooks/use-is-modal-open';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/features/shadcn/components/ui/drawer';
import { cn } from '@/features/shadcn/utils/cn';

// The views only render while the panel is open, so they are loaded on demand: this panel is mounted
// on every private page, and the chat thread brings the whole Markdown renderer with it.
const loading = () => <PanelViewLoading />;
const ChatThreadView = dynamic(() => loadChatThreadView().then((m) => m.ChatThreadView), { ssr: false, loading });
const ConversationListView = dynamic(() => loadConversationListView().then((m) => m.ConversationListView), { ssr: false, loading });
const ConversationReadView = dynamic(() => loadConversationReadView().then((m) => m.ConversationReadView), { ssr: false, loading });
const ConversationFullView = dynamic(() => loadConversationFullView().then((m) => m.ConversationFullView), { ssr: false, loading });
const QuotaExhaustedView = dynamic(() => loadQuotaExhaustedView().then((m) => m.QuotaExhaustedView), { ssr: false, loading });

export function AiAssistantPanel({ initialStoreId, userId, planType }: AiAssistantPanelProps) {
  const t = useTranslations('aiAssistant');
  const { isOpen, toggle, close } = useNaviPanel();
  const isMobile = useIsMobile();
  const pathname = usePathname();
  const isDashboard = /\/dashboard$/.test(pathname);
  // The floating trigger (and the bubble that points at it) only exists on desktop outside the
  // dashboard: on mobile Navi lives in the floating nav bar, on the dashboard in the inline card.
  const showFloatingTrigger = !isMobile && !isDashboard;
  const isModalOpen = useIsModalOpen();

  // ── Store selector ─────────────────────────────────────────────────────────
  const [activeStoreId, setActiveStoreId] = useState<string | null>(() => readChosenNaviStoreId() ?? initialStoreId);
  // true when the user picked a store during this browser session; until then, with several stores, Navi asks
  const [storeChosenExplicitly, setStoreChosenExplicitly] = useState<boolean>(() => !!readChosenNaviStoreId());
  const [storeSelectorOpen, setStoreSelectorOpen] = useState(false);

  const stores = useNaviStores(userId, activeStoreId, setActiveStoreId);
  const activeStore = stores.find((s) => s.id === activeStoreId);
  const showSelector = stores.length > 1;
  const showPicker = showSelector && !storeChosenExplicitly;

  // ── Chat ───────────────────────────────────────────────────────────────────
  const {
    messages,
    mascotState,
    isLoading,
    quotaStatus,
    sendMessage,
    startNewConversation,
    isConversationFull,
    syncFromStorage,
  } = useNaviChat({ storeId: activeStoreId, userId, planType });

  useEffect(() => {
    if (isOpen) syncFromStorage();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleStoreChange = useCallback((newStoreId: string) => {
    startNewConversation();
    setActiveStoreId(newStoreId);
    setStoreChosenExplicitly(true);
    setStoreSelectorOpen(false);
    saveChosenNaviStoreId(newStoreId);
  }, [startNewConversation]);

  // ── Mismatch detection ─────────────────────────────────────────────────────
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const { mismatchStore, setMismatchStore } = useNaviMismatch({
    pathname,
    stores,
    activeStoreId,
    messagesRef,
    handleStoreChange,
  });

  // ── View state ─────────────────────────────────────────────────────────────
  const [view, setView] = useState<PanelView>('chat');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  // ── Idle / sleeping ────────────────────────────────────────────────────────
  const [isIdle, setIsIdle] = useState(false);

  useEffect(() => {
    setIsIdle(false);
    if (isOpen) return;
    const timer = setTimeout(() => setIsIdle(true), IDLE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const wakeUp = () => { if (isIdle) setIsIdle(false); };
  const displayState: MascotState = !isOpen && isIdle ? 'sleeping' : mascotState;

  // ── Proactive bubble ───────────────────────────────────────────────────────
  const {
    isVisible: bubbleVisible,
    message: bubbleMessage,
    neverShow: bubbleNeverShow,
    dismiss: dismissBubble,
    dismissForever,
    restoreMessages: restoreBubble,
  } = useNaviBubble(isOpen || isModalOpen || !showFloatingTrigger, pathname);

  // ── Derived ────────────────────────────────────────────────────────────────
  const quotaExhausted = quotaStatus !== null && !quotaStatus.allowed;
  const panelTitle = t('title');

  const storeSelector = showSelector && storeChosenExplicitly ? (
    <NaviStoreSelector
      stores={stores}
      activeStore={activeStore}
      activeStoreId={activeStoreId}
      open={storeSelectorOpen}
      onOpenChange={setStoreSelectorOpen}
      onSelect={handleStoreChange}
    />
  ) : null;

  const mismatchBanner = mismatchStore && !showPicker ? (
    <NaviMismatchBanner
      activeStoreName={activeStore?.name}
      mismatchStoreName={mismatchStore.name}
      onSwitch={() => handleStoreChange(mismatchStore.id)}
      onDismiss={() => setMismatchStore(null)}
    />
  ) : null;

  function renderPanelContent() {
    if (showPicker) return <NaviStorePicker stores={stores} onSelect={handleStoreChange} />;
    if (quotaExhausted) return <QuotaExhaustedView />;
    if (isConversationFull) return <ConversationFullView onStartNew={startNewConversation} />;

    if (view === 'history' && activeStoreId) {
      return (
        <ConversationListView
          storeId={activeStoreId}
          onSelectConversation={(id) => { setSelectedConversationId(id); setView('conversation'); }}
          onBack={() => setView('chat')}
        />
      );
    }

    if (view === 'conversation' && selectedConversationId) {
      return (
        <ConversationReadView
          conversationId={selectedConversationId}
          onBack={() => setView('history')}
        />
      );
    }

    return (
      <ChatThreadView
        messages={messages}
        isLoading={isLoading}
        quotaStatus={quotaStatus}
        onSend={sendMessage}
        storeSubdomain={activeStore?.subdomain}
        bubbleDismissedForever={bubbleNeverShow}
        onRestoreBubble={restoreBubble}
      />
    );
  }

  return (
    <>
      {showFloatingTrigger && (
        <NaviBubble
          isVisible={bubbleVisible}
          message={bubbleMessage}
          onDismiss={dismissBubble}
          onDismissForever={dismissForever}
        />
      )}

      {/* ── Trigger button (desktop only) ── */}
      {/* On mobile, Navi is reached via the bottom nav bar's own icon
          instead (see bottom-nav-bar.tsx), so this floating trigger is
          desktop-only. On the desktop dashboard, the grid has its own
          inline NaviChatCard, so no trigger is needed there either. */}
      {showFloatingTrigger && (
        <button
          type="button"
          onClick={() => { wakeUp(); toggle(); }}
          onMouseEnter={() => { wakeUp(); preloadNaviPanel(); }}
          onFocus={preloadNaviPanel}
          aria-label={isOpen ? t('closePanel') : t('title')}
          aria-expanded={isOpen}
          data-testid="ai-panel-trigger"
          className={cn(
            // Below z-50 so dialogs, drawers, popovers and their overlays cover Navi
            // (trigger 45 > panel 44 > bubble 43).
            'fixed right-4 bottom-6',
            'z-[45]',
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
        </button>
      )}

      {/* ── Desktop panel ── */}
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
                  'z-[44]',
                  'w-[340px]',
                  'bg-background border border-border rounded-2xl shadow-2xl',
                  'flex flex-col',
                  'overflow-hidden',
                  // 10rem = bottom-24 (6rem) + the sticky private header (h-16), which is z-50
                  // and would otherwise cover the panel's own header on short screens.
                  'h-[480px] max-h-[calc(100dvh-10rem)]',
                )}
                data-testid="ai-panel-desktop"
              >
                <PanelHeaderContent
                  mascotState={displayState}
                  title={panelTitle}
                  hasMessages
                  onNewConversation={startNewConversation}
                  onHistory={() => setView('history')}
                  storeSelector={storeSelector}
                />
                {mismatchBanner}
                {renderPanelContent()}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ── Mobile panel (Drawer) ── */}
      {/* Fullscreen when opened from the dashboard (replaces the inline
          NaviChatCard there); a 70vh bottom sheet everywhere else. */}
      {(!isDashboard || isMobile) && (
        <div className="block lg:hidden">
          <Drawer open={isOpen && isMobile} onOpenChange={(open) => !open && close()}>
            <DrawerContent
              className={cn(
                'flex flex-col',
                isDashboard ? 'h-[100dvh] mt-0 rounded-none' : 'h-[70vh]'
              )}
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
                  storeSelector={storeSelector}
                />
              </DrawerHeader>
              <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                {mismatchBanner}
                {renderPanelContent()}
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      )}
    </>
  );
}
