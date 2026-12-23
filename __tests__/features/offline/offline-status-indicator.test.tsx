/**
 * OfflineStatusIndicator (offline stage 7, spec 6.1)
 *
 * The header button: each state has its own text (accessible name and tooltip), icon variant and count; pending,
 * rejected and synced show the number, the others none; clicking opens the panel, which is not mounted before the
 * first click (it reads storage when it does). The panel itself is a stub here (`offline-status-panel.test.tsx`).
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { ConnectivityHarness } from '@/__tests__/helpers/connectivity-harness';
import { createQueueValue, queuedOperation, queuedSale, syncedItem } from '@/__tests__/helpers/offline-queue-fixtures';
import type { QueueScenario } from '@/__tests__/helpers/offline-queue-fixtures';
import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { OfflineQueueContext } from '@/features/offline/providers/offline-queue-context';

mock.module('@/features/offline/components/offline-status-panel', () => ({
  OfflineStatusPanel: ({ open, onClose }: { open: boolean; onClose: () => void }) => (
    <div data-testid="panel" data-open={String(open)}>
      <button type="button" onClick={onClose}>
        close-panel
      </button>
    </div>
  ),
}));

const { OfflineStatusIndicator } = await import('@/features/offline/components/offline-status-indicator');

function renderIndicator(scenario: QueueScenario = {}) {
  const { value } = createQueueValue(scenario);

  return render(
    <ConnectivityHarness initial={scenario.connectivity ?? 'online'}>
      <OfflineQueueContext.Provider value={value}>
        <OfflineStatusIndicator />
      </OfflineQueueContext.Provider>
    </ConnectivityHarness>
  );
}

const indicator = () => document.querySelector('[data-state]') as HTMLElement;

afterEach(() => {
  cleanup();
});

describe('OfflineStatusIndicator: one state, one text', () => {
  it('idle: "Sin pendientes", resting button, no number', () => {
    renderIndicator();

    expect(indicator().getAttribute('data-state')).toBe('idle');
    expect(indicator().getAttribute('aria-label')).toBe('Sin pendientes');
    expect(indicator().textContent?.trim()).toBe('');
  });

  it('offline without a queue: the offline text, no number', () => {
    renderIndicator({ connectivity: 'offline' });

    expect(indicator().getAttribute('data-state')).toBe('offline');
    expect(indicator().getAttribute('aria-label')).toMatch(/^Sin conexi/);
    expect(indicator().textContent?.trim()).toBe('');
  });

  it('unreachable without a queue: also the offline state', () => {
    renderIndicator({ connectivity: 'unreachable' });

    expect(indicator().getAttribute('data-state')).toBe('offline');
  });

  it('pending: the count of sales and shift operations, in singular and plural', () => {
    const view = renderIndicator({ orders: [queuedSale('a')] });

    expect(indicator().getAttribute('data-state')).toBe('pending');
    expect(indicator().getAttribute('aria-label')).toBe('1 pendiente de subir');
    expect(indicator().textContent?.trim()).toBe('1');

    view.unmount();
    renderIndicator({ orders: [queuedSale('a'), queuedSale('b')], cashShiftOperations: [queuedOperation('o')] });

    expect(indicator().getAttribute('aria-label')).toBe('3 pendientes de subir');
    expect(indicator().textContent?.trim()).toBe('3');
  });

  it('offline with a pending sale: pending wins, the number shows', () => {
    renderIndicator({ connectivity: 'offline', orders: [queuedSale('a')] });

    expect(indicator().getAttribute('data-state')).toBe('pending');
    expect(indicator().textContent?.trim()).toBe('1');
  });

  it('synced: "Se subió 1" / "Se subieron 2" for a few seconds', () => {
    renderIndicator({ recentSynced: [syncedItem('a'), syncedItem('b')] });

    expect(indicator().getAttribute('data-state')).toBe('synced');
    expect(indicator().getAttribute('aria-label')).toBe('Se subieron 2');
    expect(indicator().textContent?.trim()).toBe('2');
  });

  it('synced long ago: back to resting', () => {
    renderIndicator({ recentSynced: [syncedItem('a', { syncedAt: new Date(Date.now() - 60_000).toISOString() })] });

    expect(indicator().getAttribute('data-state')).toBe('idle');
  });

  it('rejected: the number of rejected ones (not the pending ones) and the "revisalas" text', () => {
    renderIndicator({ orders: [queuedSale('a'), queuedSale('b', { status: 'requires_review' }), queuedSale('c', { status: 'requires_review' })] });

    expect(indicator().getAttribute('data-state')).toBe('rejected');
    expect(indicator().getAttribute('aria-label')).toBe('2 rechazadas: revisalas');
    expect(indicator().textContent?.trim()).toBe('2');
  });

  it('needsLogin: the session text with everything that is waiting, no number', () => {
    renderIndicator({ needsLogin: true, orders: [queuedSale('a'), queuedSale('b', { status: 'requires_review' })] });

    expect(indicator().getAttribute('data-state')).toBe('needsLogin');
    expect(indicator().getAttribute('aria-label')).toMatch(/entr. de nuevo para subir 2 pendientes$/);
    expect(indicator().textContent?.trim()).toBe('');
  });

  it('needsLogin with an empty queue: the plain text, no count', () => {
    renderIndicator({ needsLogin: true });

    expect(indicator().getAttribute('data-state')).toBe('needsLogin');
    expect(indicator().getAttribute('aria-label')).toMatch(/^Tu sesi.n venci.: entr. de nuevo$/);
  });

  it('needsLogin wins over a rejected sale and an offline connection', () => {
    renderIndicator({ needsLogin: true, connectivity: 'offline', orders: [queuedSale('b', { status: 'requires_review' })] });

    expect(indicator().getAttribute('data-state')).toBe('needsLogin');
  });
});

describe('OfflineStatusIndicator: the panel', () => {
  it('is not mounted until the first click', () => {
    renderIndicator();

    expect(screen.queryByTestId('panel')).toBeNull();
  });

  it('opens on click, closes with its own close, and stays mounted for the next open', () => {
    renderIndicator({ orders: [queuedSale('a')] });

    fireEvent.click(indicator());
    expect(screen.getByTestId('panel').getAttribute('data-open')).toBe('true');

    fireEvent.click(screen.getByText('close-panel'));
    expect(screen.getByTestId('panel').getAttribute('data-open')).toBe('false');

    fireEvent.click(indicator());
    expect(screen.getByTestId('panel').getAttribute('data-open')).toBe('true');
  });
});
