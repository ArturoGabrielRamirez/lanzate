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
 *
 * Multi-store flow:
 * - On first open (no localStorage entry) → store picker cards appear
 * - Once a store is chosen it's saved to localStorage and chat loads
 * - The header dropdown allows switching stores from within the chat
 */


import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, History, RotateCcw, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getNaviStoreListAction } from '@/features/ai-assistant/actions/get-navi-store-list.action';
import { ChatThreadView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/chat-thread-view';
import { ConversationFullView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-full-view';
import { ConversationListView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-list-view';
import { ConversationReadView } from '@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-read-view';
import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import { MASCOT_NAME, NAVI_STORE_STORAGE_KEY } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { useNaviBubble } from '@/features/ai-assistant/hooks/use-navi-bubble';
import { useNaviChat } from '@/features/ai-assistant/hooks/use-navi-chat';
import type { NaviChatCardProps, NaviStoreOption, PanelView } from '@/features/ai-assistant/types/ai-assistant.types';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/features/shadcn/components/ui/popover';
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

  // ── Store selector state ────────────────────────────────────────────────
  const [activeStoreId, setActiveStoreId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(NAVI_STORE_STORAGE_KEY) ?? storeId;
    } catch {
      return storeId;
    }
  });
  // true when the user has explicitly chosen a store (via picker or localStorage)
  const [storeChosenExplicitly, setStoreChosenExplicitly] = useState<boolean>(() => {
    try {
      return !!localStorage.getItem(NAVI_STORE_STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [stores, setStores] = useState<NaviStoreOption[]>([]);
  const [storesLoaded, setStoresLoaded] = useState(false);
  const [storeSelectorOpen, setStoreSelectorOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getNaviStoreListAction(userId).then((result) => {
      if (cancelled) return;
      if (!result.hasError && result.payload) {
        const list = result.payload;
        setStores(list);
        // Single-store users skip the picker — auto-confirm their only store
        if (list.length <= 1) {
          const only = list[0]?.id ?? null;
          if (only) {
            setActiveStoreId(only);
            setStoreChosenExplicitly(true);
          }
        }
        // If stored storeId is no longer valid, reset to first available
        if (activeStoreId && !list.some((s) => s.id === activeStoreId)) {
          const fallback = list[0]?.id ?? null;
          setActiveStoreId(fallback);
          try { if (fallback) localStorage.setItem(NAVI_STORE_STORAGE_KEY, fallback); } catch { /* ignore */ }
        }
      }
      setStoresLoaded(true);
    });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // ── View state ─────────────────────────────────────────────────────────
  const [view, setView] = useState<PanelView>('chat');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  const {
    messages,
    mascotState,
    isLoading,
    quotaStatus,
    sendMessage,
    startNewConversation,
    isConversationFull,
  } = useNaviChat({
    storeId: activeStoreId,
    userId,
    planType,
  });

  const handleStoreChange = useCallback((newStoreId: string) => {
    startNewConversation();
    setActiveStoreId(newStoreId);
    setStoreChosenExplicitly(true);
    setStoreSelectorOpen(false);
    setView('chat');
    try { localStorage.setItem(NAVI_STORE_STORAGE_KEY, newStoreId); } catch { /* ignore */ }
  }, [startNewConversation]);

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

  const activeStore = stores.find((s) => s.id === activeStoreId);
  const showSelector = stores.length > 1;
  const showPicker = storesLoaded && stores.length > 1 && !storeChosenExplicitly;

  // Header dropdown — only visible once a store is chosen (picker is gone)
  const storeSelector = showSelector && storeChosenExplicitly ? (
    <Popover open={storeSelectorOpen} onOpenChange={setStoreSelectorOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 max-w-[90px] px-2 py-1 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors truncate"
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

  function renderStorePicker() {
    return (
      <div className="flex-1 flex flex-col items-center justify-start gap-5 p-5 pt-8 overflow-y-auto">
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="text-sm font-semibold text-foreground">¿Con cuál tienda querés hablar?</span>
          <span className="text-xs text-muted-foreground">Podés cambiar en cualquier momento desde el selector de arriba</span>
        </div>
        <div className="flex flex-col gap-3 w-full">
          {stores.map((store) => (
            <button
              key={store.id}
              type="button"
              onClick={() => handleStoreChange(store.id)}
              className="flex items-center gap-4 w-full px-4 py-3.5 rounded-xl border border-border hover:border-primary/40 hover:bg-muted/40 transition-colors text-left"
            >
              <NaviMascot state="searching" size={48} />
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-base font-medium text-foreground truncate">{store.name}</span>
                {store.role === 'EMPLOYEE' && (
                  <span className="text-xs text-muted-foreground">Empleado</span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  function renderChatContent() {
    // Show store picker when user hasn't chosen yet and has multiple stores
    if (showPicker) return renderStorePicker();

    // Brief loading while we check how many stores this user has
    if (!storesLoaded && !storeChosenExplicitly) {
      return (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </div>
      );
    }

    // Guard checks always take precedence over view state
    if (isConversationFull) {
      return <ConversationFullView onStartNew={startNewConversation} />;
    }

    // History list view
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

    // Conversation read view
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
        storeSubdomain={activeStore?.subdomain ?? storeSubdomain}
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
        padding="sm"
        rounded="sm"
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
                {!showPicker && <NaviMascot state={mascotState} size={52} />}
                {storeSelector}
                <span className="font-semibold text-sm text-foreground flex-1 flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  {MASCOT_NAME}
                </span>
                {!showPicker && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setView('history')}
                    className="gap-1 text-xs text-muted-foreground hover:text-foreground px-2"
                    aria-label="Ver historial de conversaciones"
                    title="Historial"
                  >
                    <History className="h-3.5 w-3.5" />
                    Historial
                  </Button>
                )}
                {!showPicker && (
                  <button
                    type="button"
                    onClick={startNewConversation}
                    className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
                    aria-label="Nueva conversación"
                    title="Nueva conversación"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
                  aria-label="Cerrar chat"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Chat content — store picker, loading, or ChatThreadView */}
              {renderChatContent()}
            </BaseSurface>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
