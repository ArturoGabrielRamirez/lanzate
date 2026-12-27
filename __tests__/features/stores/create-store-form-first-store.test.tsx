/**
 * CreateStoreFormContent, first-store flow (first-time guidance, stage 3: G2)
 *
 * What is real: the guide manager, StoreCreatedGuideProvider (and its screen), OnboardingUserContext,
 * intl, the router and pathname (NavigationHarness), and the dialog shell. What is replaced because
 * mounting the five real steps and the real stepper would only test them: useCreateStoreContext (fixed
 * values, valid step 1), the five steps and the header (null), and the Stepper (one button that calls
 * `onFinalStepCompleted`, i.e. the real "Crear tienda" trigger). createStoreAction and sonner's toast are mocks.
 *
 * Covers: first store reserves BEFORE the action; cancels on error result, duplicated subdomain and a
 * throw; success with the flag unset shows the screen without navigating; first store with the flag set
 * takes the toast + push + release-on-navigation path; second store never reserves and keeps the old path.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { useEffect } from 'react';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { createRouterSpy, NavigationHarness } from '@/__tests__/helpers/navigation-harness';
import { render } from '@/__tests__/helpers/render-with-intl';
import { Dialog } from '@/features/global/components/dialog/dialog';
import { GLOBAL_PRISMA_MESSAGES } from '@/features/global/constants';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_IDS, GUIDE_PRIORITY, TOUR_CLAIM_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider, useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { StoreCreatedGuideProvider } from '@/features/onboarding/guides/providers/store-created-guide-provider';
import { clearOnboardingCompleted, isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import messages from '@/messages/es.json';


const USER = 'user-create-store';
const FLAG = guideStorageId(GUIDE_IDS.storeCreated);

const toastError = mock((_message: string) => {});
const toastSuccess = mock((_message: string) => {});
mock.module('sonner', () => ({
  toast: { error: toastError, success: toastSuccess },
  Toaster: () => null,
}));

type ActionResult = { hasError: boolean; message?: string; messageValues?: Record<string, unknown>; payload?: { name: string; subdomain: string } };
let actionImpl: () => Promise<ActionResult>;
const createStoreAction = mock((_input: Record<string, unknown>) => actionImpl());
mock.module('@/features/stores/actions/create-store.action', () => ({ createStoreAction }));

const setStep = mock((_step: number) => {});
const setIsSubmitting = mock((_value: boolean) => {});
const closeDialog = mock(() => {});
const reset = mock(() => {});
const contextValue = {
  step: 5,
  setStep,
  isStepValid: { 1: true },
  closeDialog,
  reset,
  setIsSubmitting,
  isSubmitting: false,
  values: {
    basicInfo: { name: 'Café Sol', subdomain: 'Cafe-Sol', description: '' },
    media: { logo: [], banner: [] },
    contact: { phone: '', email: '' },
    fulfillment: { supportsDelivery: true, supportsPickup: true, deliveryFlatRate: null, deliveryFreeAbove: null },
    settings: { isPublic: true, taxRate: null },
  },
};
mock.module('@/features/stores/components/create-store-form/create-store-provider', () => ({
  useCreateStoreContext: () => contextValue,
  CreateStoreProvider: ({ children }: { children: unknown }) => children,
  CreateStoreContext: {},
}));
mock.module('@/features/stores/components/create-store-form/steps', () => ({
  StoreBasicInfoStep: () => null,
  StoreMediaStep: () => null,
  StoreContactStep: () => null,
  StoreFulfillmentStep: () => null,
  StoreSettingsStep: () => null,
}));
mock.module('@/features/stores/components/create-store-form/create-store-dialog-header', () => ({ CreateStoreDialogHeader: () => null }));
mock.module('@/features/stores/components/create-store-form/custom-step-indicator', () => ({ CustomStepIndicator: () => null }));
mock.module(
  '@/features/global/components/stepper',
  () =>
    mockBarrelExports('features/global/components/stepper/index.ts', {
      Stepper: ({ onFinalStepCompleted, children }: { onFinalStepCompleted: () => void; children: unknown }) => (
        <div>
          <button type="button" onClick={onFinalStepCompleted}>
            submit-store
          </button>
          {children as never}
        </div>
      ),
      Step: ({ children }: { children: unknown }) => children,
    }),
);

const { CreateStoreFormContent } = await import('@/features/stores/components/create-store-form/create-store-form-content');

const seen: { active: string | null; claim: ((id: string, p: number) => void) | null } = { active: null, claim: null };
function Probe() {
  const { activeId, claim } = useGuideManager();
  useEffect(() => {
    seen.active = activeId;
    seen.claim = claim;
  });
  return null;
}

const push = mock((_href: string) => {});
let setPathname: ((next: string) => void) | null = null;
const onReady = (fn: (next: string) => void) => {
  setPathname = fn;
};
const onCreated = mock(() => {});

function setup(hasOwnStore: boolean, pathname = '/dashboard') {
  return render(
    <NavigationHarness router={createRouterSpy(push)} initialPathname={pathname} onReady={onReady}>
      <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: hasOwnStore, hasOwnStore, isRecentAccount: true }}>
        <GuideManagerProvider>
          <StoreCreatedGuideProvider>
            <Probe />
            <Dialog open>
              <CreateStoreFormContent onCreated={onCreated} />
            </Dialog>
          </StoreCreatedGuideProvider>
        </GuideManagerProvider>
      </OnboardingUserContext.Provider>
    </NavigationHarness>,
  );
}

/** Click the final "create" button inside act and let the async transition settle. */
async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'submit-store' }));
  });
}

const OK: ActionResult = { hasError: false, payload: { name: 'Café Sol', subdomain: 'cafe-sol' } };
const screenTitle = () => screen.queryByText(messages.onboarding.guides.storeCreated.title.replace('{name}', 'Café Sol'));

beforeEach(() => {
  clearOnboardingCompleted(FLAG, USER);
  for (const spy of [toastError, toastSuccess, createStoreAction, setStep, setIsSubmitting, closeDialog, reset, push, onCreated]) spy.mockClear();
  actionImpl = async () => OK;
  seen.active = null;
  seen.claim = null;
});
afterEach(cleanup);

describe('first store (no own store yet, flag unset)', () => {
  it('reserves the turn BEFORE the action runs, and a tour cannot take it meanwhile', async () => {
    let finish: (value: ActionResult) => void = () => {};
    actionImpl = () =>
      new Promise<ActionResult>((resolve) => {
        finish = resolve;
      });
    setup(false);
    await submit();
    await waitFor(() => expect(createStoreAction).toHaveBeenCalledTimes(1));
    // The action has not answered yet: the turn is already held (reserved, nothing shown).
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    expect(screenTitle()).toBeNull();

    // The revalidation makes the dashboard tour eligible while the action is still running.
    act(() => seen.claim?.(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour));
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);

    await act(async () => finish(OK));
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
  });

  it('does not reserve when the step is not valid (validation fails before anything happens)', async () => {
    contextValue.isStepValid = { 1: false } as never;
    try {
      setup(false);
      await submit();
      expect(seen.active).toBeNull();
      expect(createStoreAction).not.toHaveBeenCalled();
      expect(setStep).toHaveBeenCalledWith(1);
    } finally {
      contextValue.isStepValid = { 1: true } as never;
    }
  });

  it('sends the subdomain in lower case', async () => {
    setup(false);
    await submit();
    await waitFor(() => expect(createStoreAction).toHaveBeenCalled());
    expect(createStoreAction.mock.calls[0]?.[0]).toMatchObject({ name: 'Café Sol', subdomain: 'cafe-sol' });
  });

  it('success: shows "Tu tienda está lista", closes the form, does NOT navigate and keeps the turn', async () => {
    setup(false);
    await submit();
    await waitFor(() => expect(screenTitle()).toBeTruthy());
    expect(closeDialog).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    expect(setIsSubmitting).toHaveBeenLastCalledWith(false);
  });

  it('error result: cancels the reservation, shows the error toast, no screen', async () => {
    actionImpl = async () => ({ hasError: true, message: 'errors.store.genericError' });
    setup(false);
    await submit();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(seen.active).toBeNull();
    expect(screenTitle()).toBeNull();
    expect(push).not.toHaveBeenCalled();
    expect(closeDialog).not.toHaveBeenCalled();
    expect(setIsSubmitting).toHaveBeenLastCalledWith(false);
  });

  it('duplicated subdomain: cancels the reservation, goes back to step 1 with the "taken" message', async () => {
    actionImpl = async () => ({
      hasError: true,
      message: GLOBAL_PRISMA_MESSAGES.UNIQUE_CONSTRAINT,
      messageValues: { field: 'subdomain' },
    });
    setup(false);
    await submit();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError).toHaveBeenCalledWith(messages.validation.store.subdomain.taken);
    expect(setStep).toHaveBeenCalledWith(1);
    expect(seen.active).toBeNull();
    expect(screenTitle()).toBeNull();
  });

  it('the action throws: cancels the reservation and shows the generic error', async () => {
    const spy = mock(() => {});
    const original = console.error;
    console.error = spy;
    actionImpl = async () => {
      throw new Error('network');
    };
    try {
      setup(false);
      await submit();
      await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    } finally {
      console.error = original;
    }
    expect(toastError).toHaveBeenCalledWith(messages.errors.store.genericError);
    expect(seen.active).toBeNull();
    expect(screenTitle()).toBeNull();
    expect(setIsSubmitting).toHaveBeenLastCalledWith(false);
  });

  it('after a failed attempt the next tour can take the turn (nothing left reserved)', async () => {
    actionImpl = async () => ({ hasError: true, message: 'errors.store.genericError' });
    setup(false);
    await submit();
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    act(() => seen.claim?.(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour));
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
  });

  it('success without payload (defensive): does not open the screen, takes the toast + push path', async () => {
    actionImpl = async () => ({ hasError: false });
    setup(false);
    await submit();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
    expect(screenTitle()).toBeNull();
  });
});

describe('first store with the "store ready" flag already set (short path)', () => {
  beforeEach(() => {
    window.localStorage.setItem(`onboarding-tour-completed-${FLAG}-${USER}`, '1');
  });

  it('shows the createdWithBranch toast, pushes to the store and keeps the turn until the route changes', async () => {
    setup(false, '/dashboard');
    await submit();
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
    expect(toastSuccess).toHaveBeenCalledWith(messages.store.create.form.messages.createdWithBranch);
    expect(push).toHaveBeenCalledWith('/es/stores/cafe-sol');
    expect(screenTitle()).toBeNull();
    expect(closeDialog).not.toHaveBeenCalled();
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);

    act(() => setPathname?.('/stores/cafe-sol'));
    expect(seen.active).toBeNull();
  });

  it('the "Creando..." redirect state shows the redirecting text', async () => {
    setup(false);
    await submit();
    await waitFor(() => expect(screen.getByText(messages.store.create.form.messages.redirecting)).toBeTruthy());
  });

  it('still reserves while the action runs and cancels on error', async () => {
    let finish: (value: ActionResult) => void = () => {};
    actionImpl = () =>
      new Promise<ActionResult>((resolve) => {
        finish = resolve;
      });
    setup(false);
    await submit();
    await waitFor(() => expect(createStoreAction).toHaveBeenCalledTimes(1));
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    await act(async () => finish({ hasError: true, message: 'errors.store.genericError' }));
    expect(toastError).toHaveBeenCalled();
    expect(seen.active).toBeNull();
  });
});

describe('second store onwards (already has an own store)', () => {
  it('never reserves the turn, not even during the action', async () => {
    let finish: (value: ActionResult) => void = () => {};
    actionImpl = () =>
      new Promise<ActionResult>((resolve) => {
        finish = resolve;
      });
    setup(true);
    await submit();
    await waitFor(() => expect(createStoreAction).toHaveBeenCalledTimes(1));
    expect(seen.active).toBeNull();
    await act(async () => finish(OK));
    expect(seen.active).toBeNull();
  });

  it('keeps the old path: toast createdWithBranch + push, no screen, nothing held afterwards', async () => {
    setup(true, '/stores');
    await submit();
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
    expect(toastSuccess).toHaveBeenCalledWith(messages.store.create.form.messages.createdWithBranch);
    expect(push).toHaveBeenCalledWith('/es/stores/cafe-sol');
    expect(screenTitle()).toBeNull();
    expect(closeDialog).not.toHaveBeenCalled();
    expect(seen.active).toBeNull();
  });

  it('an error does not touch the guide manager (a tour waiting keeps its turn)', async () => {
    actionImpl = async () => ({ hasError: true, message: 'errors.store.genericError' });
    setup(true);
    act(() => seen.claim?.(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour));
    await submit();
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
  });

  it('does not mark the "store ready" flag', async () => {
    setup(true);
    await submit();
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });
});
