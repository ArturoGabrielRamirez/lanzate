/**
 * CreateProductFormContent, Esc with the "?" panel (first-time guidance, stage 4: G3)
 *
 * Real: intl, the dialog shell (its Radix Esc handler) and the multi-step keyboard hook (react-hotkeys-hook).
 * Replaced: the create-product context (a mutable step, spies for setStep and closeDialog), the shared form
 * content, createProductAction and the header (a stub that shows `helpOpen` and calls `onHelpOpenChange`,
 * which is the contract the real header has with this component).
 *
 * Covers: with the panel open, Esc closes ONLY the panel (no setStep, no closeDialog, the dialog stays); the
 * next Esc goes back a step; with the panel closed in step 3 Esc goes back; in step 1 Esc closes the dialog;
 * changing step with the panel open closes it; the toggle keeps working and Esc then goes back again.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { PathParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { createRouterSpy, NavigationHarness } from '@/__tests__/helpers/navigation-harness';
import { render } from '@/__tests__/helpers/render-with-intl';
import { Dialog } from '@/features/global/components/dialog/dialog';

mock.module('sonner', () => ({ toast: { success: () => 'id', error: () => {}, dismiss: () => {} }, Toaster: () => null }));
mock.module('@/features/products/actions', () =>
  mockBarrelExports('features/products/actions/index.ts', { createProductAction: async () => ({ hasError: false }) }),
);

const closeDialog = mock(() => {});
const setStep = mock((next: number) => {
  contextValue.step = next;
});
const contextValue = {
  step: 3,
  setStep,
  isStepValid: { 1: true, 2: true, 3: true },
  closeDialog,
  reset: () => {},
  setIsSubmitting: () => {},
  isSubmitting: false,
  values: {},
  totalSteps: 4,
};
mock.module('@/features/products/hooks', () =>
  mockBarrelExports('features/products/hooks/index.ts', { useCreateProductContext: () => contextValue }),
);
mock.module('@/features/products/utils', () =>
  mockBarrelExports('features/products/utils/index.ts', { mapFormStateToActionInput: () => ({}) }),
);
mock.module('@/features/products/components/create-form/create-product-dialog-header', () => ({
  CreateProductDialogHeader: ({ helpOpen, onHelpOpenChange }: { helpOpen?: boolean; onHelpOpenChange?: (open: boolean) => void }) => (
    <div>
      <span data-testid="help-state">{String(helpOpen)}</span>
      <button type="button" onClick={() => onHelpOpenChange?.(!helpOpen)}>
        toggle-help
      </button>
    </div>
  ),
}));
mock.module('@/features/products/components/shared/product-form-content', () => ({
  ProductFormContent: ({ headerComponent }: { headerComponent: React.ReactNode }) => <div>{headerComponent}</div>,
}));

const { CreateProductFormContent } = await import('@/features/products/components/create-form/create-product-form-content');

const noop = () => {};

function ui() {
  return (
    <PathParamsContext.Provider value={{ subdomain: 'mi-tienda' }}>
      <NavigationHarness router={createRouterSpy(mock(() => {}))} initialPathname="/stores/mi-tienda/products" onReady={noop}>
        <Dialog open>
          <CreateProductFormContent storeId="store-1" onGoBack={noop} onCancel={noop} />
        </Dialog>
      </NavigationHarness>
    </PathParamsContext.Provider>
  );
}

const helpState = () => screen.getByTestId('help-state').textContent;
const toggle = () => fireEvent.click(screen.getByRole('button', { name: 'toggle-help' }));
const pressEsc = () => {
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape', code: 'Escape' });
};
// The panel closes in a 0ms timeout (so the step hotkey of the same keydown still sees it open)
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)); });

beforeEach(() => {
  contextValue.step = 3;
  closeDialog.mockClear();
  setStep.mockClear();
});
afterEach(cleanup);

describe('Esc in step 3 with the "?" panel', () => {
  it('starts closed', () => {
    render(ui());
    expect(helpState()).toBe('false');
  });

  it('with the panel open, Esc closes ONLY the panel: no setStep, no closeDialog, the dialog stays', async () => {
    render(ui());
    toggle();
    expect(helpState()).toBe('true');

    pressEsc();
    await waitFor(() => expect(helpState()).toBe('false'));
    await settle();

    expect(setStep).not.toHaveBeenCalled();
    expect(closeDialog).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('the second Esc, with the panel closed, goes back a step (setStep(2))', async () => {
    render(ui());
    toggle();
    pressEsc();
    await waitFor(() => expect(helpState()).toBe('false'));
    await settle();

    pressEsc();
    expect(setStep).toHaveBeenCalledTimes(1);
    expect(setStep).toHaveBeenCalledWith(2);
    expect(closeDialog).not.toHaveBeenCalled();
  });

  it('with the panel closed Esc goes back a step', () => {
    render(ui());
    pressEsc();
    expect(setStep).toHaveBeenCalledTimes(1);
    expect(setStep).toHaveBeenCalledWith(2);
  });

  it('the toggle keeps working after an Esc and Esc then goes back again', async () => {
    render(ui());
    toggle();
    pressEsc();
    await waitFor(() => expect(helpState()).toBe('false'));
    await settle();

    toggle();
    expect(helpState()).toBe('true');
    toggle();
    expect(helpState()).toBe('false');

    pressEsc();
    expect(setStep).toHaveBeenCalledWith(2);
  });

  it('opening the panel again after closing it with Esc closes it with Esc again, without leaving the step', async () => {
    render(ui());
    for (let i = 0; i < 2; i++) {
      toggle();
      expect(helpState()).toBe('true');
      pressEsc();
      await waitFor(() => expect(helpState()).toBe('false'));
      await settle();
    }
    expect(setStep).not.toHaveBeenCalled();
    expect(closeDialog).not.toHaveBeenCalled();
  });

  it('changing step with the panel open closes it, and it is closed when coming back to step 3', () => {
    const view = render(ui());
    toggle();
    expect(helpState()).toBe('true');

    contextValue.step = 2;
    view.rerender(ui());
    expect(helpState()).toBe('false');

    contextValue.step = 3;
    view.rerender(ui());
    expect(helpState()).toBe('false');
  });
});

describe('Esc in the other steps', () => {
  it('in step 1 Esc calls closeDialog and does not go back', () => {
    contextValue.step = 1;
    render(ui());
    pressEsc();
    expect(closeDialog).toHaveBeenCalledTimes(1);
    expect(setStep).not.toHaveBeenCalled();
  });

  it('in step 2 Esc goes back to step 1', () => {
    contextValue.step = 2;
    render(ui());
    pressEsc();
    expect(setStep).toHaveBeenCalledWith(1);
    expect(closeDialog).not.toHaveBeenCalled();
  });
});
