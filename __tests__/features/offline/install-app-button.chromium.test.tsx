/**
 * InstallAppButton Tests (Chromium)
 *
 * The install event is kept in a module-level store of the hook, loaded once per process, so the
 * tests of this file run in order and share it: first no event, then the event, then
 * `appinstalled` (which is permanent, so it goes last). The platform is Chrome on Windows, set
 * before the hook loads. The iOS flow lives in install-app-button.ios.test.tsx (its own process).
 */

import { afterEach, beforeAll, describe, expect, it, mock } from 'bun:test';

import { act, cleanup, render, renderHook, screen } from '@/__tests__/helpers/render-with-intl';

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36';

// The hook reads the platform when it is first loaded, so the navigator is set before the import.
Object.defineProperty(window.navigator, 'userAgent', { value: CHROME_UA, configurable: true });
Object.defineProperty(window.navigator, 'platform', { value: 'Win32', configurable: true });
Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 0, configurable: true });

const { InstallAppButton } = await import('@/features/offline/components/install-app-button');
const { useInstallPrompt } = await import('@/features/offline/hooks/use-install-prompt');
const { DropDrawer, DropDrawerContent } = await import('@/features/shadcn/components/ui/dropdrawer');

afterEach(cleanup);

function renderButton(onShowIosInstructions = mock(() => {})) {
  render(
    <DropDrawer open>
      <DropDrawerContent>
        <InstallAppButton onShowIosInstructions={onShowIosInstructions} />
      </DropDrawerContent>
    </DropDrawer>,
  );
  return onShowIosInstructions;
}

function fireInstallPrompt(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const promptSpy = mock(async () => {});
  const event = Object.assign(new window.Event('beforeinstallprompt', { cancelable: true }), {
    prompt: promptSpy,
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, promptSpy };
}

describe('InstallAppButton on Chromium', () => {
  beforeAll(() => {
    expect(window.navigator.userAgent).toBe(CHROME_UA);
  });

  it('renders nothing before the browser offers the install event', () => {
    renderButton();

    expect(screen.queryByText('Instalar la app')).toBeNull();
  });

  it('the hook reports chromium, not installed, cannot prompt yet', () => {
    const { result } = renderHook(() => useInstallPrompt());

    expect(result.current.platform).toBe('chromium');
    expect(result.current.isInstalled).toBe(false);
    expect(result.current.canPromptInstall).toBe(false);
  });

  it('promptInstall without an event answers "unavailable"', async () => {
    const { result } = renderHook(() => useInstallPrompt());

    expect(await result.current.promptInstall()).toBe('unavailable');
  });

  it('shows the item once the event arrives and calls prompt() on click, once', async () => {
    renderButton();
    const { event, promptSpy } = fireInstallPrompt();

    // The browser's own mini-infobar is suppressed.
    expect(event.defaultPrevented).toBe(true);

    const item = await screen.findByText('Instalar la app');
    await act(async () => {
      item.click();
    });

    expect(promptSpy).toHaveBeenCalledTimes(1);
    // The event is single use: the item goes away whatever the person answered.
    expect(screen.queryByText('Instalar la app')).toBeNull();
  });

  it('does not open the iOS instructions on Chromium', async () => {
    const onShowIosInstructions = renderButton();
    fireInstallPrompt();

    const item = await screen.findByText('Instalar la app');
    await act(async () => {
      item.click();
    });

    expect(onShowIosInstructions).not.toHaveBeenCalled();
  });

  it('a dismissed prompt also drops the event', async () => {
    const { result } = renderHook(() => useInstallPrompt());
    fireInstallPrompt('dismissed');
    expect(result.current.canPromptInstall).toBe(true);

    let outcome = '';
    await act(async () => {
      outcome = await result.current.promptInstall();
    });

    expect(outcome).toBe('dismissed');
    expect(result.current.canPromptInstall).toBe(false);
  });

  it('is hidden once the app is installed (appinstalled), even with a pending event', async () => {
    renderButton();
    fireInstallPrompt();
    await screen.findByText('Instalar la app');

    act(() => {
      window.dispatchEvent(new window.Event('appinstalled'));
    });

    expect(screen.queryByText('Instalar la app')).toBeNull();
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.isInstalled).toBe(true);
    expect(result.current.canPromptInstall).toBe(false);
  });
});
