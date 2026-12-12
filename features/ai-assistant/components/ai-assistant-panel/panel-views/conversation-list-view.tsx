"use client";

/**
 * ConversationListView
 *
 * Displays a scrollable list of past conversations for the active store.
 * Loads data on mount via `listConversationsAction` and handles four states:
 * - loading: centered spinner
 * - empty:   NaviMascot + "no conversations yet" message
 * - error:   inline error message
 * - list:    scrollable rows, each showing date, preview, and Activa/Cerrada badge
 *
 * Clicking a row calls `onSelectConversation(id)`.
 * The "← Volver" button at the top calls `onBack`.
 */

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { listConversationsAction } from '@/features/ai-assistant/actions/list-conversations.action';
import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import {
  CONVERSATION_DATE_FORMAT_OPTIONS,
  CONVERSATION_LIST_LOCALE,
} from '@/features/ai-assistant/constants';
import type {
  ConversationListItem,
  ConversationListItemProps,
  ConversationListViewProps,
} from '@/features/ai-assistant/types/ai-assistant.types';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { Text } from '@/features/global/components/typography/text/text';

// ---------------------------------------------------------------------------
// ConversationListItemRow — a single row in the history list
// ---------------------------------------------------------------------------

function ConversationListItemRow({ item, onSelect }: ConversationListItemProps) {
  const isClosed = item.closedAt !== null;

  const formattedDate = new Intl.DateTimeFormat(
    CONVERSATION_LIST_LOCALE,
    CONVERSATION_DATE_FORMAT_OPTIONS,
  ).format(new Date(item.createdAt));

  return (
    <Button type="button" variant="row" size="row" onClick={() => onSelect(item.id)}>
      <span className="flex w-full flex-col gap-1">
        {/* Date + badge row */}
        <span className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{formattedDate}</span>
          <Badge size="sm" variant={isClosed ? 'muted' : 'primary'}>
            {isClosed ? 'Cerrada' : 'Activa'}
          </Badge>
        </span>

        {/* Preview text */}
        <span className="text-xs text-foreground/80 leading-snug line-clamp-2">
          {item.preview || <span className="italic text-muted-foreground">Sin mensajes</span>}
        </span>
      </span>
    </Button>
  );
}

// ---------------------------------------------------------------------------
// ConversationListView — main component
// ---------------------------------------------------------------------------

export function ConversationListView({
  storeId,
  onSelectConversation,
  onBack,
}: ConversationListViewProps) {
  const t = useTranslations('aiAssistant');
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setHasError(false);

      const result = await listConversationsAction({ storeId });

      if (cancelled) return;

      if (result.hasError) {
        setHasError(true);
      } else {
        setConversations(result.payload!.conversations);
      }

      setIsLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [storeId]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Header with back button */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border shrink-0">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver
        </Button>
        <span className="text-xs font-medium text-muted-foreground flex-1 text-center pr-8">
          Historial
        </span>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto p-3 min-h-0">
        {/* Loading state */}
        {isLoading && (
          <div className="flex items-center justify-center h-full">
            <Spinner size="md" className="text-muted-foreground" />
          </div>
        )}

        {/* Error state */}
        {!isLoading && hasError && (
          <div className="flex items-center justify-center h-full px-4">
            <Text size="caption" tone="destructive" align="center">{t('history.loadError')}</Text>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !hasError && conversations.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
            <NaviMascot state="ready" size={64} />
            <Text size="caption" className="px-4">
              Todavía no tenés conversaciones anteriores.
            </Text>
          </div>
        )}

        {/* Conversation list */}
        {!isLoading && !hasError && conversations.length > 0 && (
          <div className="flex flex-col gap-2">
            {conversations.map((item) => (
              <ConversationListItemRow
                key={item.id}
                item={item}
                onSelect={onSelectConversation}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
