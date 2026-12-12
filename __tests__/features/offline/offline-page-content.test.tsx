/**
 * OfflinePageContent Tests
 *
 * The "no connection" screen: title and description, "Reintentar" reloads the current URL (the URL of the screen is
 * the page that failed), and the home link is always there; the sales link shows only when `GET_STATUS` says `/<locale>/new-sale` is saved. It
 * cannot call any server action: the only thing it asks is the service worker.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { act, cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import type { GetStatusResponse } from '@/features/offline/types/service-worker.types';
import en from '@/messages/en.json';
import es from '@/messages/es.json';


const sendServiceWorkerMessage = mock(async (_message: unknown): Promise<GetStatusResponse | null> => null);

mock.module('@/features/offline/utils/send-service-worker-message', () => ({ sendServiceWorkerMessage }));

const { OfflinePageContent } = await import('@/features/offline/components/offline-page-content');

const reload = mock(() => {});
const originalReload = window.location.reload;

function status(urls: string[]): GetStatusResponse {
  return { buildId: 'b', staticCached: 1, staticTotal: 1, docs: urls.map((url) => ({ url, savedAt: null })) };
}

beforeEach(() => {
  sendServiceWorkerMessage.mockReset();
  sendServiceWorkerMessage.mockImplementation(async () => null);
  reload.mockClear();
  Object.defineProperty(window.location, 'reload', { configurable: true, value: reload });
});

afterEach(() => {
  cleanup();
  Object.defineProperty(window.location, 'reload', { configurable: true, value: originalReload });
});

describe('OfflinePageContent', () => {
  it('shows the title, the description and the retry button (es)', async () => {
    render(<OfflinePageContent />);

    expect(screen.getByText(es.offline.page.title)).toBeTruthy();
    expect(screen.getByText(es.offline.page.description)).toBeTruthy();
    expect(screen.getByRole('button', { name: es.offline.page.retry })).toBeTruthy();
    await waitFor(() => expect(sendServiceWorkerMessage).toHaveBeenCalled());
  });

  it('it asks the worker only for GET_STATUS', async () => {
    render(<OfflinePageContent />);

    await waitFor(() => expect(sendServiceWorkerMessage).toHaveBeenCalledTimes(1));
    expect(sendServiceWorkerMessage.mock.calls[0][0]).toEqual({ type: 'GET_STATUS' });
  });

  it('"Reintentar" reloads the page', async () => {
    render(<OfflinePageContent />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: es.offline.page.retry }));
    });

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('no worker answer: the retry and the home link, no sales link', async () => {
    render(<OfflinePageContent />);

    await waitFor(() => expect(sendServiceWorkerMessage).toHaveBeenCalled());
    await act(async () => {});

    expect(screen.getByRole('button', { name: es.offline.page.retry })).toBeTruthy();
    expect(screen.getByText(es.offline.page.goHome).closest('a')?.getAttribute('href')).toContain('/dashboard');
    expect(screen.queryByText(es.offline.page.goSell)).toBeNull();
  });

  it('the home link is there from the first render, before any answer', () => {
    sendServiceWorkerMessage.mockImplementation(() => new Promise(() => {}));
    render(<OfflinePageContent />);

    expect(screen.getByText(es.offline.page.goHome).closest('a')?.getAttribute('href')).toContain('/dashboard');
  });

  it('dashboard saved: the home link, not the sales one', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => status(['/es/dashboard']));
    render(<OfflinePageContent />);

    await act(async () => {});
    expect(screen.getByText(es.offline.page.goHome).closest('a')?.getAttribute('href')).toContain('/dashboard');
    expect(screen.queryByText(es.offline.page.goSell)).toBeNull();
  });

  it('only new-sale saved: the sales link and the home one too', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => status(['/es/new-sale']));
    render(<OfflinePageContent />);

    expect(await screen.findByText(es.offline.page.goSell)).toBeTruthy();
    expect(screen.getByText(es.offline.page.goHome)).toBeTruthy();
  });

  it('both saved: both links', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => status(['/es/dashboard', '/es/new-sale']));
    render(<OfflinePageContent />);

    expect(await screen.findByText(es.offline.page.goSell)).toBeTruthy();
    expect(screen.getByText(es.offline.page.goHome)).toBeTruthy();
  });

  it('pages saved only in another locale do not count', async () => {
    sendServiceWorkerMessage.mockImplementation(async () => status(['/en/dashboard', '/en/new-sale', '/es/stores/x/operations']));
    render(<OfflinePageContent />);

    await waitFor(() => expect(sendServiceWorkerMessage).toHaveBeenCalled());
    await act(async () => {});

    expect(screen.getByText(es.offline.page.goHome)).toBeTruthy();
    expect(screen.queryByText(es.offline.page.goSell)).toBeNull();
  });

  it('an answer that arrives after unmounting does not update anything', async () => {
    let resolve: (value: GetStatusResponse | null) => void = () => {};

    sendServiceWorkerMessage.mockImplementation(() => new Promise((res) => (resolve = res)));

    const { unmount } = render(<OfflinePageContent />);

    unmount();
    await act(async () => {
      resolve(status(['/es/new-sale']));
    });

    expect(screen.queryByText(es.offline.page.goSell)).toBeNull();
  });
});

describe('OfflinePageContent noDataYet (offline stage 6)', () => {
  const originalPath = window.location.pathname;

  afterEach(() => window.history.pushState({}, '', originalPath));

  async function renderAt(path: string, urls: string[] | null) {
    window.history.pushState({}, '', path);
    sendServiceWorkerMessage.mockImplementation(async () => (urls ? status(urls) : null));
    render(<OfflinePageContent />);
    await waitFor(() => expect(sendServiceWorkerMessage).toHaveBeenCalled());
    await act(async () => {});
  }

  it('a saved kind of page (dashboard) with no copy saved: the "no data yet" message', async () => {
    await renderAt('/es/dashboard', ['/es/new-sale']);

    expect(screen.getByText(es.offline.page.noDataYet)).toBeTruthy();
    expect(screen.queryByText(es.offline.page.description)).toBeNull();
  });

  it('the store home with no copy saved: the "no data yet" message', async () => {
    await renderAt('/es/stores/abc/operations', []);

    expect(screen.getByText(es.offline.page.noDataYet)).toBeTruthy();
  });

  it('the page has a copy saved: the generic description', async () => {
    await renderAt('/es/dashboard', ['/es/dashboard']);

    expect(screen.getByText(es.offline.page.description)).toBeTruthy();
    expect(screen.queryByText(es.offline.page.noDataYet)).toBeNull();
  });

  it('a copy saved in another language counts as saved (matched without locale)', async () => {
    await renderAt('/es/dashboard', ['/en/dashboard']);

    expect(screen.getByText(es.offline.page.description)).toBeTruthy();
  });

  it('a page the app does not save (profile): the generic description', async () => {
    await renderAt('/es/profile', []);

    expect(screen.getByText(es.offline.page.description)).toBeTruthy();
    expect(screen.queryByText(es.offline.page.noDataYet)).toBeNull();
  });

  it('no worker answer: the generic description (nothing known)', async () => {
    await renderAt('/es/dashboard', null);

    expect(screen.getByText(es.offline.page.description)).toBeTruthy();
  });

  it('the message exists in es and en, and the retry and home buttons stay', async () => {
    await renderAt('/es/dashboard', []);

    expect(en.offline.page.noDataYet.length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: es.offline.page.retry })).toBeTruthy();
    expect(screen.getByText(es.offline.page.goHome)).toBeTruthy();
  });
});

describe('offline.page messages', () => {
  it('es and en have the same keys, all non-empty', () => {
    const esKeys = Object.keys(es.offline.page).sort();
    const enKeys = Object.keys(en.offline.page).sort();

    expect(enKeys).toEqual(esKeys);
    expect(esKeys.length).toBeGreaterThan(0);

    for (const key of esKeys) {
      expect((es.offline.page as Record<string, string>)[key].trim().length).toBeGreaterThan(0);
      expect((en.offline.page as Record<string, string>)[key].trim().length).toBeGreaterThan(0);
    }
  });

  it('the english texts are not the spanish ones (they were translated)', () => {
    expect(en.offline.page.title).not.toBe(es.offline.page.title);
    expect(en.offline.page.retry).not.toBe(es.offline.page.retry);
  });

  it('the keys the component uses exist', () => {
    for (const key of ['title', 'description', 'retry', 'goSell', 'goHome', 'noDataYet']) {
      expect(key in es.offline.page).toBe(true);
      expect(key in en.offline.page).toBe(true);
    }
  });
});
