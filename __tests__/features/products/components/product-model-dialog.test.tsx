/**
 * ProductModelDialog + its hook-up in CreateProductFormDialog (first-time guidance, stage 4: G3)
 *
 * Real: intl, the guide manager, OnboardingUserContext, the flag (localStorage + memory), the create-product
 * provider, the dialog shells and the two-tab explainer. Replaced: `next/dynamic` (the phases of the create
 * dialog become a marker, so the real form is not loaded), the barcode lookup action, `useIsMobile`.
 * "The create dialog is open" is read from the real context (`isOpen`) through a probe.
 *
 * Covers: the guide shows when the trigger is clicked only with isFirstProduct, without the flag and
 * without a draft; "Crear mi primer producto" opens the create dialog ONCE and only after the guide closed;
 * "Ahora no", Esc, the X and a click outside do NOT open it; the flag is written on every way of closing;
 * the two tabs, with their diagrams (a hint per element, square corners); the toolbar button (no
 * isFirstProduct) never shows it.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { useEffect } from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { clearOnboardingCompleted, isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import messages from '@/messages/es.json';

// Radix Collapsible / Tabs ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
mock.module('next/dynamic', () => ({
  default: () =>
    function PhaseStub() {
      return <div data-testid="phase-stub" />;
    },
}));
mock.module('@/features/products/actions/lookup-barcode.action', () => ({
  lookupBarcodeAction: async () => ({ hasError: true }),
}));

const { CreateProductFormDialog } = await import('@/features/products/components/create-form/create-product-form-dialog');
const { CreateProductProvider, useCreateProductContext } = await import(
  '@/features/products/components/create-form/create-product-provider'
);
const { ProductModelDialog } = await import('@/features/products/components/guides/product-model-dialog');

const USER = 'user-product-model';
const FLAG = guideStorageId(GUIDE_IDS.productModelDialog);
const guide = messages.onboarding.guides.productModel;
const dialogMsg = messages.onboarding.guides.dialog;
const concept = messages.onboarding.guides.concept.productModel;

let opened = 0;
function Probe() {
  const { isOpen, setValues } = useCreateProductContext();
  useEffect(() => {
    if (isOpen) opened += 1;
  }, [isOpen]);
  return (
    <>
      <span data-testid="create-open">{String(isOpen)}</span>
      <button type="button" onClick={() => setValues({ basicInfo: { name: 'Remera a medio cargar' } } as never)}>
        make-draft
      </button>
    </>
  );
}

function setup(isFirstProduct?: boolean) {
  return render(
    <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: true, hasOwnStore: true, isRecentAccount: true }}>
      <GuideManagerProvider>
        <CreateProductProvider>
          <Probe />
          <CreateProductFormDialog
            storeId="store-1"
            trigger={<button type="button">abrir-crear</button>}
            {...(isFirstProduct === undefined ? {} : { isFirstProduct })}
          />
        </CreateProductProvider>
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
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});

describe('when the guide shows', () => {
  it('first product, no flag, no draft: clicking the trigger shows the guide and does NOT open the create dialog', async () => {
    setup(true);
    await waitFor(() => expect(screen.getByRole('button', { name: 'abrir-crear' })).toBeTruthy());
    await clickTrigger();

    expect(guideTitle()).toBeTruthy();
    expect(screen.getByText(guide.intro)).toBeTruthy();
    expect(screen.getByRole('button', { name: guide.cta })).toBeTruthy();
    expect(screen.getByRole('button', { name: dialogMsg.later })).toBeTruthy();
    expect(createOpen()).toBe(false);
    // Showing is not seeing: the flag is written when it closes
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });

  it.each([
    ['false', false],
    ['undefined (the toolbar button does not pass the prop)', undefined],
  ])('isFirstProduct %s: the click opens the create dialog directly, no guide', async (_label, value) => {
    setup(value);
    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
  });

  it('with the flag already set the click opens the create dialog directly', async () => {
    window.localStorage.setItem(`onboarding-tour-completed-${FLAG}-${USER}`, '1');
    setup(true);
    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
  });

  it('with a draft (a name already typed) the guide does not show, the create dialog opens', async () => {
    setup(true);
    fireEvent.click(screen.getByRole('button', { name: 'make-draft' }));
    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });

  it('a blank name is not a draft (spaces only)', async () => {
    function BlankDraft() {
      const { setValues } = useCreateProductContext();
      return <button type="button" onClick={() => setValues({ basicInfo: { name: '   ' } } as never)}>blank-draft</button>;
    }
    render(
      <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: true, hasOwnStore: true, isRecentAccount: true }}>
        <GuideManagerProvider>
          <CreateProductProvider>
            <BlankDraft />
            <CreateProductFormDialog storeId="store-1" trigger={<button type="button">abrir-crear</button>} isFirstProduct />
          </CreateProductProvider>
        </GuideManagerProvider>
      </OnboardingUserContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'blank-draft' }));
    await clickTrigger();
    expect(guideTitle()).toBeTruthy();
  });
});

describe('"Crear mi primer producto"', () => {
  it('closes the guide and opens the create dialog exactly once, after the guide closed', async () => {
    setup(true);
    await clickTrigger();
    expect(guideTitle()).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: guide.cta }));

    // The guide is gone first and the create dialog has not been opened yet (deferred until it closed)
    expect(createOpen()).toBe(false);
    expect(opened).toBe(0);
    await waitFor(() => expect(createOpen()).toBe(true), { timeout: 2000 });
    await waitFor(() => expect(guideTitle()).toBeNull());
    await wait(700);
    expect(opened).toBe(1);
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
  });

  it('after it, opening again from the trigger goes straight to the create dialog (flag set)', async () => {
    setup(true);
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
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
  }

  it('"Ahora no"', async () => {
    setup(true);
    await clickTrigger();
    fireEvent.click(screen.getByRole('button', { name: dialogMsg.later }));
    await expectClosedOnlyWithFlag();
  });

  it('Esc', async () => {
    setup(true);
    await clickTrigger();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    await expectClosedOnlyWithFlag();
  });

  it('the X', async () => {
    setup(true);
    await clickTrigger();
    const close = screen.getAllByRole('button').find((b) => /cerrar|close/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`));
    expect(close).toBeTruthy();
    fireEvent.click(close as HTMLElement);
    await expectClosedOnlyWithFlag();
  });

  it('a click outside', async () => {
    setup(true);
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

  it('after closing it (not "Crear mi primer producto") the next click opens the create dialog and the guide never comes back', async () => {
    setup(true);
    await clickTrigger();
    fireEvent.click(screen.getByRole('button', { name: dialogMsg.later }));
    await waitFor(() => expect(guideTitle()).toBeNull());

    await clickTrigger();
    expect(guideTitle()).toBeNull();
    expect(createOpen()).toBe(true);
  });
});

describe('the dialog and its diagram', () => {
  const renderGuide = () => render(<ProductModelDialog open onDismiss={() => {}} onStart={() => {}} />);

  it('title, intro and the product model diagram, with no tabs (simple and variants are the same drawing)', () => {
    renderGuide();
    expect(screen.getByText(guide.title)).toBeTruthy();
    expect(screen.getByText(guide.intro)).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    for (const label of [concept.customersTag, concept.productDescription, concept.shelfTag, concept.singleVariant, concept.createdByLanzate]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it('starts as a simple product: one variant and no options on the product yet', () => {
    renderGuide();
    expect(screen.getByText('1 variante')).toBeTruthy();
    expect(screen.queryByRole('button', { name: concept.options.size.off })).toBeNull();
    expect(screen.queryByRole('button', { name: concept.options.color.off })).toBeNull();
  });

  it('the main button has the focus when it opens', () => {
    renderGuide();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: guide.cta }));
  });

  it('"Crear mi primer producto" calls onDismiss first and onStart once, after the close', async () => {
    const order: string[] = [];
    const onDismiss = mock(() => { order.push('dismiss'); });
    const onStart = mock(() => { order.push('start'); });
    render(<ProductModelDialog open onDismiss={onDismiss} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: guide.cta }));
    expect(order).toEqual(['dismiss']);
    await waitFor(() => expect(onStart).toHaveBeenCalledTimes(1), { timeout: 2000 });
    await wait(600);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['dismiss', 'start']);
  });

  it('"Ahora no" never calls onStart', async () => {
    const onStart = mock(() => {});
    render(<ProductModelDialog open onDismiss={() => {}} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: dialogMsg.later }));
    await wait(600);
    expect(onStart).not.toHaveBeenCalled();
  });
});
