/**
 * Navi history views: a failed action shows the fixed translated text
 *
 * Stage 1. The views used to paint `result.message` (a raw i18n key such as
 * `errors.store.notFound`). Now they show `aiAssistant.history.loadError`.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import messages from '@/messages/es.json';

const RAW_KEY = 'errors.store.notFound';
const LOAD_ERROR = messages.aiAssistant.history.loadError;

const listConversationsAction = mock(async (_params: unknown): Promise<unknown> => ({ hasError: false, message: '', payload: { conversations: [] } }));
const loadConversationHistoryAction = mock(async (_params: unknown): Promise<unknown> => ({ hasError: false, message: '', payload: { messages: [] } }));

mock.module('@/features/ai-assistant/actions/list-conversations.action', () => ({ listConversationsAction }));
mock.module('@/features/ai-assistant/actions/load-conversation-history.action', () => ({ loadConversationHistoryAction }));

const { ConversationListView } = await import('@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-list-view');
const { ConversationReadView } = await import('@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-read-view');

beforeEach(() => {
  listConversationsAction.mockClear();
  loadConversationHistoryAction.mockClear();
});

afterEach(cleanup);

describe('ConversationListView', () => {
  it('action error: shows history.loadError and never the raw key', async () => {
    listConversationsAction.mockImplementation(async () => ({ hasError: true, message: RAW_KEY, payload: null }));

    render(<ConversationListView storeId="store-1" onSelectConversation={() => {}} onBack={() => {}} />);

    await waitFor(() => expect(screen.getByText(LOAD_ERROR)).toBeDefined());
    expect(screen.queryByText(RAW_KEY)).toBeNull();
    expect(screen.queryByText(RAW_KEY, { exact: false })).toBeNull();
    expect(listConversationsAction).toHaveBeenCalledWith({ storeId: 'store-1' });
  });

  it('success with no conversations: no error text', async () => {
    listConversationsAction.mockImplementation(async () => ({ hasError: false, message: '', payload: { conversations: [] } }));

    render(<ConversationListView storeId="store-1" onSelectConversation={() => {}} onBack={() => {}} />);

    await waitFor(() => expect(listConversationsAction).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText(LOAD_ERROR)).toBeNull();
  });
});

describe('ConversationReadView', () => {
  it('action error: shows history.loadError and never the raw key', async () => {
    loadConversationHistoryAction.mockImplementation(async () => ({ hasError: true, message: RAW_KEY, payload: null }));

    render(<ConversationReadView conversationId="conv-1" onBack={() => {}} />);

    await waitFor(() => expect(screen.getByText(LOAD_ERROR)).toBeDefined());
    expect(screen.queryByText(RAW_KEY, { exact: false })).toBeNull();
    expect(loadConversationHistoryAction).toHaveBeenCalledWith({ conversationId: 'conv-1' });
  });

  it('success: no error text', async () => {
    loadConversationHistoryAction.mockImplementation(async () => ({ hasError: false, message: '', payload: { messages: [] } }));

    render(<ConversationReadView conversationId="conv-1" onBack={() => {}} />);

    await waitFor(() => expect(loadConversationHistoryAction).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText(LOAD_ERROR)).toBeNull();
  });
});
