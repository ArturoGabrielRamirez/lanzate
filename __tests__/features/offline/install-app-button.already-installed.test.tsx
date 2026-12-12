/**
 * InstallAppButton Tests (appinstalled seen before the module loaded)
 *
 * `window.__lanzateAppInstalled` set before the hook loads: no button, even if an event was also saved. Own file
 * (own process) because the hook's store is module-level.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render, renderHook, screen } from '@/__tests__/helpers/render-with-intl';

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36';

Object.defineProperty(window.navigator, 'userAgent', { value: CHROME_UA, configurable: true });
Object.defineProperty(window.navigator, 'platform', { value: 'Win32', configurable: true });
Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 0, configurable: true });

const w = window as unknown as Record<string, unknown>;
w.__lanzateAppInstalled = true;
w.__lanzateInstallPrompt = Object.assign(new window.Event('beforeinstallprompt'), {
  prompt: mock(async () => {}),
  userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
});

const { InstallAppButton } = await import('@/features/offline/components/install-app-button');
const { useInstallPrompt } = await import('@/features/offline/hooks/use-install-prompt');
const { DropDrawer, DropDrawerContent } = await import('@/features/shadcn/components/ui/dropdrawer');

afterEach(cleanup);

describe('InstallAppButton when appinstalled already fired', () => {
  it('does not show the item', () => {
    render(
      <DropDrawer open>
        <DropDrawerContent>
          <InstallAppButton onShowIosInstructions={mock(() => {})} />
        </DropDrawerContent>
      </DropDrawer>,
    );

    expect(screen.queryByText('Instalar la app')).toBeNull();
  });

  it('the hook reports installed and cannot prompt', () => {
    const { result } = renderHook(() => useInstallPrompt());

    expect(result.current.isInstalled).toBe(true);
    expect(result.current.canPromptInstall).toBe(false);
  });
});
