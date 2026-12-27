/**
 * InstallAppButton Tests (event captured before the module loaded)
 *
 * The early capture script stores the event in `window.__lanzateInstallPrompt` before hydration. Here the global is set
 * BEFORE the hook module is imported: the button must show up and prompt() must run once. Own file (own process)
 * because the hook's store is module-level and cannot be reset.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render, screen, act } from '@/__tests__/helpers/render-with-intl';

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36';

Object.defineProperty(window.navigator, 'userAgent', { value: CHROME_UA, configurable: true });
Object.defineProperty(window.navigator, 'platform', { value: 'Win32', configurable: true });
Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 0, configurable: true });

const promptSpy = mock(async () => {});
const earlyEvent = Object.assign(new window.Event('beforeinstallprompt', { cancelable: true }), {
  prompt: promptSpy,
  userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
});
(window as unknown as Record<string, unknown>).__lanzateInstallPrompt = earlyEvent;

const { InstallAppButton } = await import('@/features/offline/components/install-app-button');
const { DropDrawer, DropDrawerContent } = await import('@/features/shadcn/components/ui/dropdrawer');

afterEach(cleanup);

describe('InstallAppButton with an event captured before the module loaded', () => {
  it('shows the item without any new event, prompts once and clears the global', async () => {
    render(
      <DropDrawer open>
        <DropDrawerContent>
          <InstallAppButton onShowIosInstructions={mock(() => {})} />
        </DropDrawerContent>
      </DropDrawer>,
    );

    const item = await screen.findByText('Instalar la app');
    await act(async () => {
      item.click();
    });

    expect(promptSpy).toHaveBeenCalledTimes(1);
    expect((window as unknown as Record<string, unknown>).__lanzateInstallPrompt).toBeNull();
    expect(screen.queryByText('Instalar la app')).toBeNull();
  });
});
