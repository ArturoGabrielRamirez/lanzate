/**
 * PosHeaderIndicators (offline stage 7)
 *
 * The network LED reads the same connectivity as the global indicator (`useConnectivity`, spec 4.10):
 * online -> connected (green), unreachable (network but no answer from the server) -> warning (amber),
 * offline -> disconnected (grey). Without `ConnectivityProvider` it follows the browser.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { ConnectivityHarness, setHarnessConnectivity } from '@/__tests__/helpers/connectivity-harness';
import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import { PosHeaderIndicators } from '@/features/sales/components/pos-header-indicators';
import messages from '@/messages/es.json';

const networkLabel = messages.store.sales.pos.network;
const network = () => screen.getByLabelText(new RegExp(`^${networkLabel}: `));

afterEach(() => {
  cleanup();
});

describe('PosHeaderIndicators: the network LED', () => {
  it.each([
    ['online', 'connected', 'bg-green-500'],
    ['unreachable', 'warning', 'bg-amber-400'],
    ['offline', 'disconnected', 'bg-zinc-700'],
  ] as const)('%s -> %s (%s)', (connectivity, expected, dotClass) => {
    render(
      <ConnectivityHarness initial={connectivity}>
        <PosHeaderIndicators />
      </ConnectivityHarness>
    );

    expect(network().getAttribute('aria-label')).toBe(`${networkLabel}: ${expected}`);
    expect(network().querySelector(`.${dotClass}`)).not.toBeNull();
  });

  it('follows the provider as it changes (online -> unreachable -> offline -> online)', () => {
    render(
      <ConnectivityHarness initial="online">
        <PosHeaderIndicators />
      </ConnectivityHarness>
    );
    expect(network().getAttribute('aria-label')).toBe(`${networkLabel}: connected`);

    setHarnessConnectivity('unreachable');
    expect(network().getAttribute('aria-label')).toBe(`${networkLabel}: warning`);

    setHarnessConnectivity('offline');
    expect(network().getAttribute('aria-label')).toBe(`${networkLabel}: disconnected`);

    setHarnessConnectivity('online');
    expect(network().getAttribute('aria-label')).toBe(`${networkLabel}: connected`);
  });

  it('without the provider (a page on its own) and with a network: connected', () => {
    render(<PosHeaderIndicators />);

    expect(network().getAttribute('aria-label')).toBe(`${networkLabel}: connected`);
  });

  it('the other two LEDs (USB, camera) are still there', () => {
    render(
      <ConnectivityHarness initial="online">
        <PosHeaderIndicators />
      </ConnectivityHarness>
    );

    expect(screen.getByLabelText(/^USB: /)).toBeTruthy();
    expect(screen.getByLabelText(new RegExp(`^${messages.store.sales.pos.camera}: `))).toBeTruthy();
  });
});
