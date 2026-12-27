/**
 * PosSystemStatus (the device's state in the POS context bar; was the row of LEDs, offline stage 7)
 *
 * The connection reads the same source as the global indicator (`useConnectivity`, spec 4.10):
 * online -> green dot, unreachable (network but no answer from the server) -> amber, offline ->
 * grey. The button says the state in words too (its accessible name), and its panel lists the
 * connection and the camera. Without `ConnectivityProvider` it follows the browser.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { ConnectivityHarness, setHarnessConnectivity } from '@/__tests__/helpers/connectivity-harness';
import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { PosSystemStatus } from '@/features/sales/components/pos-system-status';
import messages from '@/messages/es.json';

const system = messages.store.sales.pos.contextBar.system;
const triggerName = (status: string) => system.trigger.replace('{status}', status);
const trigger = () => screen.getByRole('button', { name: new RegExp(`^${system.trigger.replace('{status}', '')}`) });
const dot = () => trigger().querySelector('[data-status-dot]')?.getAttribute('data-status-dot');

afterEach(() => {
  cleanup();
});

describe('PosSystemStatus', () => {
  it.each([
    ['online', system.online, 'success'],
    ['unreachable', system.unreachable, 'warning'],
    ['offline', system.offline, 'muted'],
  ] as const)('%s -> "%s", %s dot', (connectivity, label, expectedDot) => {
    render(
      <ConnectivityHarness initial={connectivity}>
        <PosSystemStatus />
      </ConnectivityHarness>
    );

    expect(trigger().getAttribute('aria-label')).toBe(triggerName(label));
    expect(dot()).toBe(expectedDot);
  });

  it('follows the provider as it changes (online -> unreachable -> offline -> online)', () => {
    render(
      <ConnectivityHarness initial="online">
        <PosSystemStatus />
      </ConnectivityHarness>
    );
    expect(dot()).toBe('success');

    setHarnessConnectivity('unreachable');
    expect(dot()).toBe('warning');

    setHarnessConnectivity('offline');
    expect(dot()).toBe('muted');

    setHarnessConnectivity('online');
    expect(dot()).toBe('success');
  });

  it('without the provider (a page on its own) and with a network: online', () => {
    render(<PosSystemStatus />);

    expect(trigger().getAttribute('aria-label')).toBe(triggerName(system.online));
  });

  it('its panel lists the connection and the camera', async () => {
    render(
      <ConnectivityHarness initial="online">
        <PosSystemStatus />
      </ConnectivityHarness>
    );

    fireEvent.click(trigger());

    await waitFor(() => expect(screen.getByText(system.title)).toBeTruthy());
    expect(screen.getByText(messages.store.sales.pos.network)).toBeTruthy();
    expect(screen.getByText(messages.store.sales.pos.camera)).toBeTruthy();
  });
});
