/**
 * "N" shortcut of the stores list -> store model dialog (first-time guidance, stage 3b)
 *
 * Real: intl, StoresListKeyboardShortcutsProvider with its hidden CreateStoreForm, the guide manager,
 * the flag. Replaced: react-hotkeys-hook (the registered callback is called by hand, as the other
 * shortcut tests do) and the form content (a marker inside the real DialogContent).
 *
 * Covers: in an account with no own store, N opens the guide once (not the form); with the flag set or with
 * an own store, N opens the form directly.
 */

import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { DialogContent, DialogDescription, DialogTitle } from '@/features/global/components/dialog/dialog';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { clearOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import es from '@/messages/es.json';

// Radix Collapsible / Tabs ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

const hotkeys: Record<string, Array<(e: { preventDefault: () => void }) => void>> = {};
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: (e: { preventDefault: () => void }) => void) => {
    // the provider re-registers on every render: keep only the latest callback
    hotkeys[keys] = [callback];
  },
}));
mock.module('@/features/stores/components/create-store-form/create-store-form-content', () => ({
  CreateStoreFormContent: () => (
    <DialogContent>
      <DialogTitle>form-title</DialogTitle>
      <DialogDescription>form-description</DialogDescription>
      <div data-testid="form-stub">form</div>
    </DialogContent>
  ),
}));

const { StoresListKeyboardShortcutsProvider } = await import(
  '@/features/stores/components/stores-list-keyboard-shortcuts-provider'
);

const USER = 'u-shortcut-store-model';
const FLAG = guideStorageId(GUIDE_IDS.storeModelDialog);
const g = es.onboarding.guides;

function setup(hasOwnStore: boolean) {
  return render(
    <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: hasOwnStore, hasOwnStore, isRecentAccount: true }}>
      <GuideManagerProvider>
        <StoresListKeyboardShortcutsProvider />
      </GuideManagerProvider>
    </OnboardingUserContext.Provider>,
  );
}

const pressN = () =>
  act(async () => {
    hotkeys['n']?.forEach((cb) => cb({ preventDefault: () => {} }));
  });
const wait = (ms: number) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

beforeEach(() => {
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});

describe('N in the stores list', () => {
  it('account with no own store, no flag: opens the guide, once, and not the form', async () => {
    setup(false);
    expect(hotkeys['n']).toBeTruthy();
    await pressN();
    expect(screen.getAllByText(g.storeModel.title)).toHaveLength(1);
    expect(screen.queryByTestId('form-stub')).toBeNull();
  });

  it('the guide\'s "Crear mi tienda" then opens the form', async () => {
    setup(false);
    await pressN();
    await act(async () => {
      screen.getByRole('button', { name: g.storeModel.cta }).click();
    });
    await waitFor(() => expect(screen.getByTestId('form-stub')).toBeTruthy(), { timeout: 2000 });
    await wait(600);
    expect(screen.getAllByTestId('form-stub')).toHaveLength(1);
    expect(screen.queryByText(g.storeModel.title)).toBeNull();
  });

  it('with the flag already set N opens the form directly', async () => {
    window.localStorage.setItem(`onboarding-tour-completed-${FLAG}-${USER}`, '1');
    setup(false);
    await pressN();
    expect(screen.queryByText(g.storeModel.title)).toBeNull();
    expect(screen.getByTestId('form-stub')).toBeTruthy();
  });

  it('with an own store (second store) N opens the form directly, no guide', async () => {
    setup(true);
    await pressN();
    expect(screen.queryByText(g.storeModel.title)).toBeNull();
    expect(screen.getByTestId('form-stub')).toBeTruthy();
  });
});
