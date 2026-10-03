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
import { ChevronDown, History, RotateCcw, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getNaviStoreListAction } from '@/features/ai-assistant/actions/get-navi-store-list.action';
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
import type { AiAssistantPanelProps, MascotState, NaviStoreOption, PanelHeaderContentProps, PanelView } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/features/shadcn/components/ui/drawer';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/features/shadcn/components/ui/popover';
import { cn } from '@/features/shadcn/utils/cn';


function PanelHeaderContent({ mascotState, title, hasMessages, onNewConversation, onHistory, storeSelector }: PanelHeaderContentProps & { storeSelector?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 border-b border-border shrink-0">
      <NaviMascot state={mascotState} size={56} />
      {storeSelector}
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

const NAVI_STORE_STORAGE_KEY = 'navi_active_store';

export function AiAssistantPanel({ initialStoreId, userId, planType }: AiAssistantPanelProps) {
  const t = useTranslations('aiAssistant');
  const { isOpen, toggle, close } = useNaviPanel();
  const isMobile = useIsMobile();
  const pathname = usePathname();
  // On the dashboard, the embedded card is the entry point — suppress the floating trigger/bubble
  const isDashboard = /\/dashboard$/.test(pathname);

  // ── Store selector state ────────────────────────────────────────────────
  const [activeStoreId, setActiveStoreId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(NAVI_STORE_STORAGE_KEY) ?? initialStoreId;
    } catch {
      return initialStoreId;
    }
  });
  const [stores, setStores] = useState<NaviStoreOption[]>([]);
  const [storeSelectorOpen, setStoreSelectorOpen] = useState(false);
  const [mismatchStore, setMismatchStore] = useState<NaviStoreOption | null>(null);

  useEffect(() => {
    let cancelled = false;
    getNaviStoreListAction(userId).then((result) => {
      if (cancelled) return;
      if (!result.hasError && result.payload) {
        const list = result.payload;
        setStores(list);
        // If the stored storeId is no longer valid, reset to the first available
        if (activeStoreId && !list.some((s) => s.id === activeStoreId)) {
          const fallback = list[0]?.id ?? null;
          setActiveStoreId(fallback);
          try { if (fallback) localStorage.setItem(NAVI_STORE_STORAGE_KEY, fallback); } catch { /* ignore */ }
        }
      }
    });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const {
    messages,
    mascotState,
    isLoading,
    quotaStatus,
    sendMessage,
    startNewConversation,
    isConversationFull,
    syncFromStorage,
  } = useNaviChat({
    storeId: activeStoreId,
    userId,
    planType,
  });

  // When the panel opens, sync messages from sessionStorage in case the NaviChatCard
  // (dashboard widget) wrote to the same key while this panel was hidden.
  useEffect(() => {
    if (isOpen) syncFromStorage();
  // syncFromStorage is stable (useCallback with storeId dep) — including it would
  // re-fire unnecessarily when storeId changes while the panel is already open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleStoreChange = useCallback((newStoreId: string) => {
    startNewConversation();
    setActiveStoreId(newStoreId);
    setStoreSelectorOpen(false);
    setMismatchStore(null);
    try { localStorage.setItem(NAVI_STORE_STORAGE_KEY, newStoreId); } catch { /* ignore */ }
  }, [startNewConversation]);

  // ── Store context mismatch detection ──────────────────────────────────────
  // When the user browses a store page, compare its subdomain against Navi's
  // active store. Auto-switch if no conversation is active; show a banner otherwise.
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const urlStoreSubdomain = pathname.match(/\/stores\/([^/]+)/)?.[1] ?? null;

  useEffect(() => {
    if (!urlStoreSubdomain || !stores.length) return;

    const urlStore = stores.find((s) => s.subdomain === urlStoreSubdomain);
    if (!urlStore) return;

    if (urlStore.id === activeStoreId) {
      setMismatchStore(null);
      return;
    }

    if (messagesRef.current.length === 0) {
      handleStoreChange(urlStore.id);
    } else {
      setMismatchStore(urlStore);
    }
  // messagesRef intentionally excluded — we only react to navigation/store changes,
  // not to every new message sent.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlStoreSubdomain, activeStoreId, stores, handleStoreChange]);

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

  const activeStore = stores.find((s) => s.id === activeStoreId);
  const showSelector = stores.length > 1;

  const storeSelector = showSelector ? (
    <Popover open={storeSelectorOpen} onOpenChange={setStoreSelectorOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 max-w-[100px] px-2 py-1 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors truncate"
          title={activeStore?.name ?? ''}
        >
          <span className="truncate">{activeStore?.name ?? '...'}</span>
          <ChevronDown className="h-3 w-3 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 p-1">
        <div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto">
          {stores.map((store) => (
            <button
              key={store.id}
              type="button"
              onClick={() => handleStoreChange(store.id)}
              className={cn(
                'flex flex-col items-start w-full px-2 py-1.5 rounded-md text-xs transition-colors text-left',
                store.id === activeStoreId
                  ? 'bg-muted text-foreground font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              )}
            >
              <span className="truncate">{store.name}</span>
              {store.role === 'EMPLOYEE' && (
                <span className="text-[10px] text-muted-foreground">(empleado)</span>
              )}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  ) : null;

  function renderMismatchBanner() {
    if (!mismatchStore) return null;
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-amber-50/80 dark:bg-amber-950/20 border-b border-amber-200/70 dark:border-amber-800/40 text-xs shrink-0">
        <span className="text-amber-700 dark:text-amber-400 flex-1 leading-snug">
          Navi está en <strong>{activeStore?.name}</strong>, estás viendo <strong>{mismatchStore.name}</strong>
        </span>
        <button
          type="button"
          onClick={() => handleStoreChange(mismatchStore.id)}
          className="text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 font-medium underline underline-offset-2 whitespace-nowrap transition-colors"
        >
          Cambiar
        </button>
        <button
          type="button"
          onClick={() => setMismatchStore(null)}
          className="text-amber-500 hover:text-amber-700 dark:text-amber-600 dark:hover:text-amber-400 ml-0.5 transition-colors"
          aria-label="Ignorar"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  function renderPanelContent() {
    // Guard checks always take precedence over view state
    if (quotaExhausted) return <QuotaExhaustedView />;
    if (isConversationFull) return <ConversationFullView onStartNew={startNewConversation} />;

    // History list view — shows all past conversations for the store
    if (view === 'history' && activeStoreId) {
      return (
        <ConversationListView
          storeId={activeStoreId}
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
        storeSubdomain={activeStore?.subdomain}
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
                  storeSelector={storeSelector}
                />
                {renderMismatchBanner()}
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
                  storeSelector={storeSelector}
                />
              </DrawerHeader>
              <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                {renderMismatchBanner()}
                {renderPanelContent()}
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      )}
    </>
  );
}
