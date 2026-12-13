/**
 * StoreModelDialog + its hook-up in CreateStoreFormDialog (first-time guidance, stage 3b)
 *
 * Real: intl, the guide manager, OnboardingUserContext, the flag (localStorage + memory), the create-store
 * provider, the dialog shells and the three-box explainer. Replaced: the form content (a marker inside the
 * real DialogContent, so the five steps and the server action are not loaded). "The create dialog is open"
 * is read from the real context (`isOpen`) through a probe.
 *
 * Covers: the guide shows when the trigger is clicked only without own store, without the flag, without a
 * draft and with a user id; "Crear mi tienda" opens the create dialog ONCE and only after the guide closed;
 * "Ahora no", Esc, the X and a click outside do NOT open it; the flag is written on every way of closing;
 * it never takes the guide manager's turn; the diagram (three boxes in a column, one hint per element,
 * "Principal" and "Opcional" badges, square corners) and the focus on the main button.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { useEffect } from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';
import { DialogContent, DialogDescription, DialogTitle } from '@/features/global/components/dialog/dialog';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider, useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { clearOnboardingCompleted, isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import messages from '@/messages/es.json';

// Radix Collapsible / Tabs ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

// Only the form content is replaced; the dialog shells stay real
mock.module('@/features/stores/components/create-store-form/create-store-form-content', () => ({
  CreateStoreFormContent: () => (
    <DialogContent>
      <DialogTitle>form-title</DialogTitle>
      <DialogDescription>form-description</DialogDescription>
      <div data-testid="form-stub">form</div>
    </DialogContent>
  ),
}));

const { CreateStoreFormDialog } = await import('@/features/stores/components/create-store-form/create-store-form-dialog');
const { CreateStoreProvider, useCreateStoreContext } = await import(
  '@/features/stores/components/create-store-form/create-store-provider'
);
const { StoreModelDialog } = await import('@/features/stores/components/guides/store-model-dialog');

const USER = 'user-store-model';
const FLAG = guideStorageId(GUIDE_IDS.storeModelDialog);
const guide = messages.onboarding.guides.storeModel;
const dialogMsg = messages.onboarding.guides.dialog;
const c = messages.onboarding.guides.concept.storeBranch;

let opened = 0;
const seen: { active: string | null } = { active: null };
function Probe() {
  const { isOpen, setValues } = useCreateStoreContext();
  const { activeId } = useGuideManager();
  useEffect(() => {
    if (isOpen) opened += 1;
  }, [isOpen]);
  useEffect(() => {
    seen.active = activeId;
  });
  return (
    <>
      <span data-testid="create-open">{String(isOpen)}</span>
      <button type="button" onClick={() => setValues({ basicInfo: { name: 'Café a medio cargar' } } as never)}>
        make-draft
      </button>
      <button type="button" onClick={() => setValues({ basicInfo: { name: '   ' } } as never)}>
        blank-draft
      </button>
    </>
  );
}

function setup({ hasOwnStore = false, userId = USER }: { hasOwnStore?: boolean; userId?: string } = {}) {
  return render(
    <OnboardingUserContext.Provider value={{ userId, hasAnyStore: hasOwnStore, hasOwnStore, isRecentAccount: true }}>
      <GuideManagerProvider>
        <CreateStoreProvider>
          <Probe />
          <CreateStoreFormDialog trigger={<button type="button">abrir-crear</button>} />
        </CreateStoreProvider>
      </GuideManagerProvider>
    </OnboardingUserContext.Provider>,
  );
}

const clickTrigger = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'abrir-crear' }));
  });
};
const guideTitle = () => screen.queryByText(guide.title);
const createOpen = () => screen.getByTestId('create-open').textContent === 'true';
const wait = (ms: number) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

beforeEach(() => {
  opened = 0;
  seen.active = null;
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});

describe('when the guide shows', () => {
  it('no own store, no flag, no draft, with user: the click shows the guide and does NOT open the form', async () => {
    setup();
    await clickTrigger();

    expect(guideTitle()).toBeTruthy();
    expect(screen.getByText(guide.intro)).toBeTruthy();
    expect(screen.getByRole('button', { name: guide.cta })).toBeTruthy();
    expect(screen.getByRole('button', { name: dialogMsg.later })).toBeTruthy();
    expect(createOpen()).toBe(false);
    expect(screen.queryByTestId('form-stub')).toBeNull();
    // Showing is not seeing: the flag is written when it closes
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });

  it('does not take the guide manager turn (it opens from a click, not by itself)', async () => {
    setup();
    await clickTrigger();
    expect(guideTitle()).toBeTruthy();
    expect(seen.active).toBeNull();
  });

  it('with an own store the click opens the form directly, no guide, no flag written', async () => {
    setup({ hasOwnStore: true });
    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
    expect(screen.getByTestId('form-stub')).toBeTruthy();
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });

  it('with the flag already set the click opens the form directly', async () => {
    window.localStorage.setItem(`onboarding-tour-completed-${FLAG}-${USER}`, '1');
    setup();
    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
  });

  it('with a draft (a name already typed) the guide does not show, the form opens', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'make-draft' }));
    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });

  it('a blank name is not a draft (spaces only): the guide shows', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'blank-draft' }));
    await clickTrigger();
    expect(guideTitle()).toBeTruthy();
    expect(createOpen()).toBe(false);
  });

  it('with an empty user id the guide does not show (the flag could not be tied to anyone)', async () => {
    setup({ userId: '' });
    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
  });
});

describe('"Crear mi tienda"', () => {
  it('closes the guide and opens the form exactly once, after the guide closed', async () => {
    setup();
    await clickTrigger();
    expect(guideTitle()).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: guide.cta }));

    // The guide is gone first and the form has not been opened yet (deferred until it closed)
    expect(createOpen()).toBe(false);
    expect(opened).toBe(0);
    await waitFor(() => expect(createOpen()).toBe(true), { timeout: 2000 });
    await waitFor(() => expect(guideTitle()).toBeNull());
    await wait(700);
    expect(opened).toBe(1);
    expect(screen.getByTestId('form-stub')).toBeTruthy();
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
  });

  it('after it, opening again from the trigger goes straight to the form (flag set)', async () => {
    setup();
    await clickTrigger();
    fireEvent.click(screen.getByRole('button', { name: guide.cta }));
    await waitFor(() => expect(createOpen()).toBe(true), { timeout: 2000 });
    expect(guideTitle()).toBeNull();
  });
});

describe('every other way of closing only closes (and writes the flag)', () => {
  const NEVER_OPENS_MS = 700;

  async function expectClosedOnlyWithFlag() {
    await waitFor(() => expect(guideTitle()).toBeNull());
    await wait(NEVER_OPENS_MS);
    expect(createOpen()).toBe(false);
    expect(opened).toBe(0);
    expect(screen.queryByTestId('form-stub')).toBeNull();
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
  }

  it('"Ahora no"', async () => {
    setup();
    await clickTrigger();
    fireEvent.click(screen.getByRole('button', { name: dialogMsg.later }));
    await expectClosedOnlyWithFlag();
  });

  it('Esc', async () => {
    setup();
    await clickTrigger();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    await expectClosedOnlyWithFlag();
  });

  it('the X', async () => {
    setup();
    await clickTrigger();
    const close = screen.getAllByRole('button').find((b) => /cerrar|close/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`));
    expect(close).toBeTruthy();
    fireEvent.click(close as HTMLElement);
    await expectClosedOnlyWithFlag();
  });

  it('a click outside', async () => {
    setup();
    await clickTrigger();
    // Radix registers its outside-pointer listener on the next tick
    await wait(30);
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    await act(async () => {
      outside.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' }) as unknown as Event);
    });
    outside.remove();
    await expectClosedOnlyWithFlag();
  });

  it('after closing it (not "Crear mi tienda") the next click opens the form and the guide never comes back', async () => {
    setup();
    await clickTrigger();
    fireEvent.click(screen.getByRole('button', { name: dialogMsg.later }));
    await waitFor(() => expect(guideTitle()).toBeNull());

    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
  });
});

describe('the dialog and its diagram', () => {
  const renderGuide = () => render(<StoreModelDialog open onDismiss={() => {}} onStart={() => {}} />);

  it('title and intro', () => {
    renderGuide();
    expect(screen.getByText(guide.title)).toBeTruthy();
    expect(screen.getByText(guide.intro)).toBeTruthy();
  });

  it('the diagram: store on top, then branch and register in that order, with the store hint below', () => {
    renderGuide();
    for (const label of [c.customersTag, c.storeUrl, c.branch, c.branchSubtitle, c.register, c.registerSubtitle, c.storeHint]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    const position = (label: string) => screen.getByText(label);
    const before = (x: HTMLElement, y: HTMLElement) => Boolean(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(position(c.storeUrl), position(c.branchSubtitle))).toBe(true);
    expect(before(position(c.branchSubtitle), position(c.registerSubtitle))).toBe(true);
  });

  it('the "Principal" badge is on the branch box and the "Opcional" badge on the register box', () => {
    renderGuide();
    const branchBox = screen.getByText(c.branch).closest('.rounded-none');
    const registerBox = screen.getByText(c.register).closest('.rounded-none');
    expect(branchBox?.textContent).toContain(c.mainBadge);
    expect(branchBox?.textContent).not.toContain(c.optionalBadge);
    expect(registerBox?.textContent).toContain(c.optionalBadge);
    expect(registerBox?.textContent).not.toContain(c.mainBadge);
  });

  it('store, branch and register are square-cornered cards; branch and register side by side, not one inside the other', () => {
    renderGuide();
    const card = (text: string) => screen.getByText(text).closest('.rounded-none') as HTMLElement;
    const store = card(c.storeUrl);
    const branch = card(c.branchSubtitle);
    const register = card(c.registerSubtitle);
    for (const box of [store, branch, register]) expect(box).toBeTruthy();
    expect(branch.contains(register)).toBe(false);
    expect(branch.parentElement).toBe(register.parentElement);
  });

  it('the main button has the focus when it opens', () => {
    renderGuide();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: guide.cta }));
  });

  it('"Crear mi tienda" calls onDismiss first and onStart once, after the close', async () => {
    const order: string[] = [];
    const onDismiss = mock(() => { order.push('dismiss'); });
    const onStart = mock(() => { order.push('start'); });
    render(<StoreModelDialog open onDismiss={onDismiss} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: guide.cta }));
    expect(order).toEqual(['dismiss']);
    await waitFor(() => expect(onStart).toHaveBeenCalledTimes(1), { timeout: 2000 });
    await wait(600);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['dismiss', 'start']);
  });

  it('"Ahora no" never calls onStart', async () => {
    const onStart = mock(() => {});
    render(<StoreModelDialog open onDismiss={() => {}} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: dialogMsg.later }));
    await wait(600);
    expect(onStart).not.toHaveBeenCalled();
  });
});
