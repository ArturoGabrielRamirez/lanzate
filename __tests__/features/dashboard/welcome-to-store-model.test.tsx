/**
 * Welcome dialog -> store model dialog -> create-store form (first-time guidance, stage 3b)
 *
 * Real: intl, the guide manager, OnboardingUserContext, the flags, DashboardWelcomeDialog, CreateStoreForm
 * (provider + dialog + the store model guide) with a button carrying ONBOARDING_IDS.firstStoreButton as
 * its trigger (what the hero does). Replaced: `next/image` (a plain img) and the form content (a marker
 * inside the real DialogContent: the five steps and the server action are not loaded).
 *
 * Covers: the first "Crear mi tienda" (welcome) opens the new guide and NOT the form; the second (the
 * guide's) opens the form, once; with the store model flag set the welcome goes straight to the form; the
 * welcome never shows both dialogs at the same time.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { DashboardWelcomeDialog } from '@/features/dashboard/components/dashboard-welcome-dialog';
import { DialogContent, DialogDescription, DialogTitle } from '@/features/global/components/dialog/dialog';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { clearOnboardingCompleted, isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import es from '@/messages/es.json';

// An SVG imported in a test is a plain path string, not the object next/image needs: a plain <img> stands in.
mock.module('next/image', () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  ),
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

// Radix Collapsible / Tabs ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

const { CreateStoreForm } = await import('@/features/stores/components/create-store-form');

const USER = 'u-welcome-store-model';
const g = es.onboarding.guides;
const WELCOME_FLAG = guideStorageId(GUIDE_IDS.welcomeDialog);
const MODEL_FLAG = guideStorageId(GUIDE_IDS.storeModelDialog);

function setup() {
  return render(
    <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: false, hasOwnStore: false, isRecentAccount: true }}>
      <GuideManagerProvider>
        <CreateStoreForm trigger={<button type="button" id={ONBOARDING_IDS.firstStoreButton}>hero</button>} />
        <DashboardWelcomeDialog />
      </GuideManagerProvider>
    </OnboardingUserContext.Provider>,
  );
}

const resetFlags = () => {
  window.localStorage.clear();
  clearOnboardingCompleted(WELCOME_FLAG, USER);
  clearOnboardingCompleted(MODEL_FLAG, USER);
};
const wait = (ms: number) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
const formOpen = () => screen.queryByTestId('form-stub') !== null;
const modelTitle = () => screen.queryByText(g.storeModel.title);

beforeEach(resetFlags);
afterEach(() => {
  cleanup();
  resetFlags();
});

describe('first time (no flags)', () => {
  it('the welcome shows first; the new guide and the form are not there yet', () => {
    setup();
    expect(screen.getByText(g.welcome.title)).toBeTruthy();
    expect(modelTitle()).toBeNull();
    expect(formOpen()).toBe(false);
  });

  it('the welcome "Crear mi tienda" opens the store model dialog and NOT the form', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: g.welcome.cta }));

    await waitFor(() => expect(modelTitle()).toBeTruthy(), { timeout: 2000 });
    await waitFor(() => expect(screen.queryByText(g.welcome.title)).toBeNull());
    await wait(500);
    expect(formOpen()).toBe(false);
    expect(isOnboardingCompleted(WELCOME_FLAG, USER)).toBe(true);
    // Showing the second guide is not seeing it yet
    expect(isOnboardingCompleted(MODEL_FLAG, USER)).toBe(false);
  });

  it('the second "Crear mi tienda" (the guide\'s) opens the form, once, and the guide is gone', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: g.welcome.cta }));
    await waitFor(() => expect(modelTitle()).toBeTruthy(), { timeout: 2000 });

    fireEvent.click(screen.getByRole('button', { name: g.storeModel.cta }));

    await waitFor(() => expect(formOpen()).toBe(true), { timeout: 2000 });
    await waitFor(() => expect(modelTitle()).toBeNull());
    await wait(700);
    expect(screen.getAllByTestId('form-stub')).toHaveLength(1);
    expect(isOnboardingCompleted(MODEL_FLAG, USER)).toBe(true);
  });

  it('"Ahora no" in the new guide does not open the form; the hero button then opens it directly', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: g.welcome.cta }));
    await waitFor(() => expect(modelTitle()).toBeTruthy(), { timeout: 2000 });

    fireEvent.click(screen.getByRole('button', { name: g.dialog.later }));
    await waitFor(() => expect(modelTitle()).toBeNull());
    await wait(700);
    expect(formOpen()).toBe(false);
    expect(isOnboardingCompleted(MODEL_FLAG, USER)).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'hero' }));
    });
    expect(modelTitle()).toBeNull();
    expect(formOpen()).toBe(true);
  });

  it('the welcome and the new guide are never on screen together', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: g.welcome.cta }));
    await waitFor(() => expect(modelTitle()).toBeTruthy(), { timeout: 2000 });
    expect(screen.queryByText(g.welcome.title)).toBeNull();
  });
});

describe('with the store model flag already set', () => {
  it('the welcome "Crear mi tienda" goes straight to the form, without the new guide', async () => {
    window.localStorage.setItem(`onboarding-tour-completed-${MODEL_FLAG}-${USER}`, '1');
    setup();
    fireEvent.click(screen.getByRole('button', { name: g.welcome.cta }));

    await waitFor(() => expect(formOpen()).toBe(true), { timeout: 2000 });
    expect(modelTitle()).toBeNull();
    await wait(500);
    expect(screen.getAllByTestId('form-stub')).toHaveLength(1);
    expect(isOnboardingCompleted(WELCOME_FLAG, USER)).toBe(true);
  });
});

describe('welcome closed without "Crear mi tienda"', () => {
  it('"Ahora no" in the welcome opens nothing; the hero button later shows the new guide', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: g.dialog.later }));
    await waitFor(() => expect(screen.queryByText(g.welcome.title)).toBeNull());
    await wait(600);
    expect(modelTitle()).toBeNull();
    expect(formOpen()).toBe(false);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'hero' }));
    });
    expect(modelTitle()).toBeTruthy();
    expect(formOpen()).toBe(false);
  });
});
