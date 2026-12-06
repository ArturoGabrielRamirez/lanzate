"use client";

/**
 * useNaviChat Hook
 *
 * Custom streaming chat hook for the Lanzatito AI assistant.
 *
 * Since the AI SDK React hooks package (@ai-sdk/react) is not installed,
 * this hook implements streaming consumption directly using the Fetch API and
 * the AI SDK v6 UIMessageStream JSON protocol emitted by `toUIMessageStreamResponse()`.
 *
 * The stream sends newline-delimited JSON objects (UIMessageChunk) with these
 * relevant types:
 * - `text-delta`: append delta to the current assistant message
 * - `tool-input-available`: a tool call is starting → set mascotState 'buscando'
 * - `tool-result`: a tool finished executing — check for artifact markers
 * - `finish`: stream completed → set mascotState 'listo'
 * - `error`: stream error → set mascotState 'error'
 *
 * Artifact extraction (Task 7.6):
 * When a `tool-result` chunk arrives with `result.artifact === 'product_card'`,
 * the hook extracts `result.product` and attaches it to the current assistant
 * message so ChatMessageList can render a ProductCardArtifact below the text.
 *
 * Mascot state machine:
 * - 'thinking'  — user submitted; waiting for first token
 * - 'searching' — tool-input-available chunk detected
 * - 'ready'     — stream finished cleanly
 * - 'error'     — network failure, non-2xx response, or stream error chunk
 *
 * Quota is fetched on mount and re-fetched after each message stream completes.
 */

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';


import { getQuotaStatusAction } from '@/features/ai-assistant/actions/get-quota-status.action';
import { resetConversationAction } from '@/features/ai-assistant/actions/reset-conversation.action';
import { AI_CHAT_ROUTE, AI_CHAT_STALL_TIMEOUT_MS } from '@/features/ai-assistant/constants/ai-assistant.constants';
import type {
  AiProductData,
  ChatMessage,
  ErrorChunk,
  MascotState,
  QuotaStatus,
  TextDeltaChunk,
  ToolOutputChunk,
  UIMessageChunk,
  UseNaviChatParams,
  UseNaviChatResult,
} from '@/features/ai-assistant/types/ai-assistant.types';
import { createStallWatchdog } from '@/features/ai-assistant/utils/stall-watchdog.utils';

// ---------------------------------------------------------------------------
// Hook implementation
// ---------------------------------------------------------------------------

function storageKey(storeId: string) {
  return `lanzatito_chat_${storeId}`;
}

function loadMessages(storeId: string): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(storageKey(storeId));
    if (!raw) return [];
    return JSON.parse(raw) as ChatMessage[];
  } catch {
    return [];
  }
}

function saveMessages(storeId: string, messages: ChatMessage[]) {
  try {
    sessionStorage.setItem(storageKey(storeId), JSON.stringify(messages));
  } catch {
    // sessionStorage unavailable (private browsing, storage full) — silently skip
  }
}

export function useNaviChat({
  storeId,
  userId,
  planType,
}: UseNaviChatParams): UseNaviChatResult {
  const t = useTranslations('aiAssistant');

  const [messages, setMessages] = useState<ChatMessage[]>(() => storeId ? loadMessages(storeId) : []);
  const [mascotState, setMascotState] = useState<MascotState>('ready');
  const [isLoading, setIsLoading] = useState(false);
  const [quotaStatus, setQuotaStatus] = useState<QuotaStatus | null>(null);
  const [isConversationFull, setIsConversationFull] = useState(false);

  // Refs to hold current values for use inside async callbacks without stale closures
  const userIdRef = useRef(userId);
  const planTypeRef = useRef(planType);
  userIdRef.current = userId;
  planTypeRef.current = planType;

  // Abort controller for cancelling in-flight requests
  const abortControllerRef = useRef<AbortController | null>(null);

  // Captures the last tool result text so it can be shown when the model
  // generates no follow-up text (Gemini Flash known issue with tool calls)
  const toolResultTextRef = useRef<string>('');

  // Tracks when 'searching' state started so we can enforce a minimum visible duration
  const searchingStartRef = useRef<number>(0);

  const fetchQuota = useCallback(async () => {
    try {
      const result = await getQuotaStatusAction({
        userId: userIdRef.current,
        planType: planTypeRef.current,
      });
      if (!result.hasError && result.payload) {
        setQuotaStatus(result.payload);
      }
    } catch {
      // No connection: runs on mount, so a rejection must not escape. The quota stays as it was.
    }
  }, []);

  // Persist messages to sessionStorage so they survive route changes within the same session
  useEffect(() => {
    if (storeId) saveMessages(storeId, messages);
  }, [storeId, messages]);

  // Fetch quota on mount (only if userId is provided)
  useEffect(() => {
    if (userId) {
      fetchQuota();
    }
  }, [userId, fetchQuota]);

  // ---------------------------------------------------------------------------
  // sendMessage — appends user message and streams the assistant reply
  // ---------------------------------------------------------------------------

  const sendMessage = useCallback(
    (text: string) => {
      if (!text.trim() || isLoading) return;

      // Block immediately if quota is exhausted — no request needed
      if (quotaStatus !== null && !quotaStatus.allowed) {
        const userMsg: ChatMessage = { id: `user-${Date.now()}`, role: 'user', content: text };
        const blockedMsg: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: t('quotaExceeded'),
        };
        setMessages((prev) => [...prev, userMsg, blockedMsg]);
        setMascotState('error');
        return;
      }

      // Cancel any in-flight request before starting a new one
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: text,
      };

      // Create a placeholder assistant message that will be updated by the stream
      const assistantId = `assistant-${Date.now()}`;
      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
      };

      setMessages((prev) => [...prev, userMessage, assistantMessage]);
      setMascotState('thinking');
      setIsLoading(true);

      // Optimistically decrement quota remaining
      setQuotaStatus((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          used: prev.used + 1,
          remaining: Math.max(0, prev.remaining - 1),
          allowed: prev.remaining - 1 > 0,
        };
      });

      // Stream the response from the route handler
      async function streamResponse() {
        // If no data arrives for a while (the model call hangs), give up and say so instead of waiting for ever
        const stall = createStallWatchdog(AI_CHAT_STALL_TIMEOUT_MS, () => controller.abort());
        if (!storeId) {
          setMascotState('error');
          setIsLoading(false);
          return;
        }
        try {
          stall.arm();
          const response = await fetch(AI_CHAT_ROUTE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text, storeId }),
            signal: controller.signal,
          });

          // Handle non-streaming error responses (quota exceeded, conversation full, etc.)
          if (!response.ok) {
            try {
              const errorData = await response.json() as { code?: string; message?: string };

              if (errorData.code === 'CONVERSATION_FULL') {
                // Remove the empty placeholder and show ConversationFullView instead
                setMessages((prev) => prev.filter((m) => m.id !== assistantId));
                setIsConversationFull(true);
                setMascotState('ready');
                setIsLoading(false);
                return;
              }

              if (errorData.code === 'QUOTA_EXCEEDED') {
                // Fill the placeholder with the i18n quota exceeded message
                setMascotState('error');
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: t('quotaExceeded') }
                      : m
                  )
                );
                setIsLoading(false);
                fetchQuota();
                return;
              }

              // Other server errors: the server message is Spanish-only, so pick the text by error code
              const errorMessage = errorData.code === 'FORBIDDEN' ? t('errors.forbidden') : t('errors.processing');
              setMascotState('error');
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: errorMessage }
                    : m
                )
              );
            } catch {
              // Empty or non-JSON error body — use generic message
              setMascotState('error');
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: t('errors.processing') }
                    : m
                )
              );
            }
            setIsLoading(false);
            fetchQuota();
            return;
          }

          // Read the UI message stream
          const reader = response.body?.getReader();
          if (!reader) {
            setMascotState('error');
            setIsLoading(false);
            return;
          }

          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            stall.arm();

            buffer += decoder.decode(value, { stream: true });

            // Process complete lines.
            // toUIMessageStreamResponse() emits SSE format: "data: {...}\n\n"
            // Each line we care about starts with "data: "; others are ignored.
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data: ')) continue;

              const jsonPart = trimmed.slice(6); // strip "data: "
              if (jsonPart === '[DONE]') continue; // flush sentinel

              try {
                const chunk = JSON.parse(jsonPart) as UIMessageChunk;

                switch (chunk.type) {
                  case 'text-delta': {
                    const delta = (chunk as TextDeltaChunk).delta;
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === assistantId
                          ? { ...m, content: m.content + delta }
                          : m
                      )
                    );
                    break;
                  }
                  case 'tool-input-available': {
                    searchingStartRef.current = Date.now();
                    setMascotState('searching');
                    break;
                  }
                  case 'tool-output-available': {
                    const toolOutput = chunk as ToolOutputChunk;
                    const output = toolOutput.output;

                    // Capture text from tool result for use as fallback when
                    // the model doesn't generate follow-up text (Gemini issue)
                    if (typeof output === 'string' && output) {
                      toolResultTextRef.current = output;
                    } else if (output !== null && typeof output === 'object') {
                      const obj = output as Record<string, unknown>;
                      if (typeof obj.summary === 'string' && obj.summary) {
                        toolResultTextRef.current = obj.summary;
                      }
                      // Detect product_card artifact marker
                      if (obj.artifact === 'product_card' && obj.product) {
                        const product = obj.product as AiProductData;
                        setMessages((prev) =>
                          prev.map((m) =>
                            m.id === assistantId
                              ? { ...m, artifact: { type: 'product_card', product } }
                              : m
                          )
                        );
                      }
                    }
                    break;
                  }
                  case 'finish': {
                    // State transition handled post-loop to enforce minimum searching duration
                    break;
                  }
                  case 'error': {
                    const errText = (chunk as ErrorChunk).errorText ?? '';
                    const isRateLimit = /quota|rate|429|exhausted|limit/i.test(errText);
                    const errorContent = isRateLimit
                      ? t('errors.rateLimited')
                      : /timeout/i.test(errText)
                        ? t('errors.timeout')
                        : t('errors.serviceUnavailable');
                    setMascotState('error');
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === assistantId && !m.content
                          ? { ...m, content: errorContent }
                          : m
                      )
                    );
                    break;
                  }
                  default:
                    // Ignore unknown chunk types (reasoning, etc.)
                    break;
                }
              } catch {
                // Ignore malformed JSON lines (e.g. keep-alive pings)
              }
            }
          }

          // Ensure 'searching' animation is visible for at least 1200ms
          // (tools execute fast so without this the animation barely flashes)
          if (searchingStartRef.current > 0) {
            const elapsed = Date.now() - searchingStartRef.current;
            const remaining = Math.max(0, 1200 - elapsed);
            if (remaining > 0) {
              await new Promise<void>((resolve) => setTimeout(resolve, remaining));
            }
            searchingStartRef.current = 0;
          }

          setMascotState((prev) => (prev === 'searching' || prev === 'thinking' ? 'ready' : prev));

          // If the model generated no text, fall back to the tool result text
          // (Gemini Flash often skips text generation after tool calls)
          const toolText = toolResultTextRef.current;
          toolResultTextRef.current = '';

          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== assistantId || m.content) return m;
              return {
                ...m,
                content: toolText || 'No pude generar una respuesta. Si el problema persiste, iniciá una nueva conversación con el botón ↺ del encabezado.',
              };
            })
          );
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            // Aborted by the watchdog (nothing arrived): say so. Aborted by the user (new message, new conversation): silent
            if (!stall.fired) return;
            setMascotState('error');
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId && !m.content ? { ...m, content: t('errors.timeout') } : m))
            );
            return;
          }
          setMascotState('error');
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId && !m.content
                ? { ...m, content: t('networkError') }
                : m
            )
          );
        } finally {
          stall.clear();
          setIsLoading(false);
          fetchQuota();
        }
      }

      void streamResponse();
    },
    [isLoading, quotaStatus, storeId, fetchQuota, t]
  );

  // ---------------------------------------------------------------------------
  // startNewConversation — clears messages and resets state
  // ---------------------------------------------------------------------------

  const startNewConversation = useCallback(() => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setMascotState('ready');
    setIsLoading(false);
    setIsConversationFull(false);
    if (storeId) {
      try { sessionStorage.removeItem(storageKey(storeId)); } catch { /* ignore */ }
      void resetConversationAction({ storeId });
    }
  }, [storeId]);

  // ---------------------------------------------------------------------------
  // syncFromStorage — re-reads persisted messages from sessionStorage.
  // Needed when the panel becomes visible after the NaviChatCard (dashboard)
  // wrote messages to the same key while the floating panel was hidden.
  // Only updates state when the in-memory list is empty and storage has content.
  // ---------------------------------------------------------------------------

  const syncFromStorage = useCallback(() => {
    if (!storeId) return;
    const stored = loadMessages(storeId);
    setMessages((prev) => (prev.length === 0 && stored.length > 0 ? stored : prev));
  }, [storeId]);

  return {
    messages,
    mascotState,
    isLoading,
    quotaStatus,
    sendMessage,
    startNewConversation,
    isConversationFull,
    syncFromStorage,
  };
}
