/**
 * CreateProductFormContent, first-product toast (first-time guidance, stage 4: G3, decision D3)
 *
 * Real: intl, the dialog shell, the router and `useParams` (the harness gives them, `{subdomain}` comes from
 * PathParamsContext) and the real `@/i18n/navigation` router. Replaced: the create-product context (fixed
 * valid values), the shared form content (one button that calls `onComplete`, the real submit trigger), the
 * header, createProductAction, mapFormStateToActionInput and sonner's toast.
 *
 * Covers: with isFirstProduct + payload.id + subdomain the success toast carries the "Ver producto" action,
 * which navigates to /stores/{subdomain}/products/{id}; if any of the three is missing it goes without an
 * action; the value of isFirstProduct is the one of the moment "Crear" is pressed.
 */

import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { PathParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { createRouterSpy, NavigationHarness } from '@/__tests__/helpers/navigation-harness';
import { render } from '@/__tests__/helpers/render-with-intl';
import { Button } from '@/features/global/components/button/button';
import { Dialog } from '@/features/global/components/dialog/dialog';
import messages from '@/messages/es.json';

import type { ReactNode } from 'react';

// The action is a React element (the global Button), not Sonner's {label, onClick}
type ToastOptions = { action?: ReactNode; classNames?: { content?: string } };
const TOAST_ID = 'toast-1';
const toastSuccess = mock((_message: string, _options?: ToastOptions) => TOAST_ID);
const toastError = mock((_message: string) => {});
const toastDismiss = mock((_id?: string | number) => {});
mock.module('sonner', () => ({ toast: { success: toastSuccess, error: toastError, dismiss: toastDismiss }, Toaster: () => null }));

type ActionResult = { hasError: boolean; message?: string; messageValues?: Record<string, unknown>; payload?: { id?: string } };
let actionImpl: () => Promise<ActionResult>;
const createProductAction = mock((_input: unknown) => actionImpl());
mock.module('@/features/products/actions', () =>
  mockBarrelExports('features/products/actions/index.ts', { createProductAction }),
);

const closeDialog = mock(() => {});
const reset = mock(() => {});
const setIsSubmitting = mock((_value: boolean) => {});
const contextValue = {
  step: 5,
  setStep: mock((_step: number) => {}),
  isStepValid: { 1: true, 3: true },
  closeDialog,
  reset,
  setIsSubmitting,
  isSubmitting: false,
  values: {},
  totalSteps: 5,
};
mock.module('@/features/products/hooks', () =>
  mockBarrelExports('features/products/hooks/index.ts', { useCreateProductContext: () => contextValue }),
);
mock.module('@/features/products/utils', () =>
  mockBarrelExports('features/products/utils/index.ts', { mapFormStateToActionInput: () => ({ storeId: 'store-1' }) }),
);
mock.module('@/features/products/components/create-form/create-product-dialog-header', () => ({
  CreateProductDialogHeader: () => null,
}));
mock.module('@/features/products/components/shared/product-form-content', () => ({
  ProductFormContent: ({ onComplete }: { onComplete: () => void }) => (
    <button type="button" onClick={onComplete}>
      submit-product
    </button>
  ),
}));

const { CreateProductFormContent } = await import('@/features/products/components/create-form/create-product-form-content');

const push = mock((_href: string) => {});
const onCreated = mock(() => {});
const noop = () => {};
const VIEW = messages.onboarding.guides.productCreated.viewAction;

function ui(isFirstProduct: boolean | undefined, storeId = 'store-1') {
  return (
    <NavigationHarness router={createRouterSpy(push)} initialPathname="/stores/mi-tienda/products" onReady={noop}>
      <Dialog open>
        <CreateProductFormContent
          storeId={storeId}
          onGoBack={noop}
          onCancel={noop}
          onCreated={onCreated}
          {...(isFirstProduct === undefined ? {} : { isFirstProduct })}
        />
      </Dialog>
    </NavigationHarness>
  );
}

function setup(isFirstProduct: boolean | undefined, params: Record<string, string> = { subdomain: 'mi-tienda' }) {
  const wrap = (node: React.ReactNode) => <PathParamsContext.Provider value={params}>{node}</PathParamsContext.Provider>;
  const view = render(wrap(ui(isFirstProduct)));
  return { ...view, rerenderWith: (next: boolean | undefined) => view.rerender(wrap(ui(next))) };
}

/** Renders the action the toast was given (it lives outside our tree, as in Sonner) and returns its button. */
function renderToastAction(callIndex = 0) {
  const action = toastSuccess.mock.calls[callIndex][1]?.action;
  expect(action).toBeTruthy();
  render(<div data-testid="toast-action">{action}</div>);
  return screen.getByRole('button', { name: VIEW });
}

const hasNoAction = (callIndex = 0) => toastSuccess.mock.calls[callIndex].length === 1;

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'submit-product' }));
  });
}

beforeEach(() => {
  for (const spy of [toastSuccess, toastError, toastDismiss, createProductAction, closeDialog, reset, setIsSubmitting, push, onCreated]) spy.mockClear();
  actionImpl = async () => ({ hasError: false, payload: { id: 'prod-1' } });
});
afterEach(cleanup);

describe('success toast of the first product', () => {
  it('carries the "Ver producto" action with isFirstProduct, a product id and a subdomain', async () => {
    setup(true);
    await submit();

    expect(createProductAction).toHaveBeenCalledTimes(1);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    const [message, options] = toastSuccess.mock.calls[0];
    expect(message).toBeTruthy();
    expect(options?.action).toBeTruthy();
    expect(renderToastAction().textContent).toBe(VIEW);
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(closeDialog).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('the action goes to /stores/{subdomain}/products/{id}', async () => {
    setup(true);
    await submit();

    expect(push).not.toHaveBeenCalled();
    fireEvent.click(renderToastAction());
    expect(push).toHaveBeenCalledTimes(1);
    // @/i18n/navigation prefixes the locale; without a locale in the harness the path is as written
    expect(push.mock.calls[0][0]).toMatch(/\/stores\/mi-tienda\/products\/prod-1$/);
  });

  it('the action uses the subdomain from the route and the id the action returned', async () => {
    actionImpl = async () => ({ hasError: false, payload: { id: 'otro-id' } });
    setup(true, { subdomain: 'cafe-sol' });
    await submit();
    fireEvent.click(renderToastAction());
    expect(push.mock.calls[0][0]).toMatch(/\/stores\/cafe-sol\/products\/otro-id$/);
  });

  it('the action is the global Button (styled by the site), not a bare element', async () => {
    setup(true);
    await submit();
    const button = renderToastAction();
    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.className).not.toBe('');
  });

  it('the action is the outline small Button with ml-auto (right side), no longer ghost or primary', async () => {
    setup(true);
    await submit();
    const button = renderToastAction();
    cleanup();

    // Reference buttons rendered with the global Button itself, so the check follows its styles
    const { getByRole } = render(
      <>
        <Button>primary-ref</Button>
        <Button variant="ghost" size="sm" className="border border-border">
          ghost-ref
        </Button>
        <Button variant="outline" size="sm" className="ml-auto">
          outline-ref
        </Button>
      </>,
    );
    const primaryClass = getByRole('button', { name: 'primary-ref' }).className;
    const ghostClass = getByRole('button', { name: 'ghost-ref' }).className;
    const outlineClass = getByRole('button', { name: 'outline-ref' }).className;

    expect(button.className).toBe(outlineClass);
    expect(button.className).not.toBe(primaryClass);
    expect(button.className).not.toBe(ghostClass);
    expect(button.className.split(/\s+/)).toContain('ml-auto');
  });

  it('the toast text gets a right margin (classNames.content = mr-4) so it does not touch the button', async () => {
    setup(true);
    await submit();
    expect(toastSuccess.mock.calls[0][1]?.classNames?.content).toBe('mr-4');
  });

  it('pressing the action closes the toast it lives in (by its id) and then navigates', async () => {
    setup(true);
    await submit();
    expect(toastDismiss).not.toHaveBeenCalled();
    fireEvent.click(renderToastAction());
    expect(toastDismiss).toHaveBeenCalledTimes(1);
    expect(toastDismiss.mock.calls[0][0]).toBe(TOAST_ID);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('without isFirstProduct (default and false) the toast has no action', async () => {
    const first = setup(undefined);
    await submit();
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(hasNoAction()).toBe(true);
    first.unmount();
    toastSuccess.mockClear();

    setup(false);
    await submit();
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(hasNoAction()).toBe(true);
  });

  it('without a subdomain in the route the toast has no action', async () => {
    setup(true, {});
    await submit();
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(hasNoAction()).toBe(true);
  });

  it('without a product id in the payload the toast has no action', async () => {
    actionImpl = async () => ({ hasError: false, payload: {} });
    setup(true);
    await submit();
    expect(hasNoAction()).toBe(true);

    cleanup();
    toastSuccess.mockClear();
    actionImpl = async () => ({ hasError: false });
    setup(true);
    await submit();
    expect(hasNoAction()).toBe(true);
  });

  it('the message is the same with and without the action', async () => {
    const first = setup(true);
    await submit();
    const withAction = toastSuccess.mock.calls[0][0];
    first.unmount();
    toastSuccess.mockClear();
    setup(false);
    await submit();
    expect(toastSuccess.mock.calls[0][0]).toBe(withAction);
  });

  it('a store with several branches keeps the branch message, with the action when it is the first', async () => {
    actionImpl = async () => ({ hasError: false, messageValues: { branch: 'Centro' }, payload: { id: 'prod-1' } });
    setup(true);
    await submit();
    const [message, options] = toastSuccess.mock.calls[0];
    expect(message).toContain('Centro');
    expect(options?.action).toBeTruthy();
    expect(renderToastAction().textContent).toBe(VIEW);
  });

  it('the value of isFirstProduct is the one of the moment "Crear" is pressed', async () => {
    let release: (value: ActionResult) => void = () => {};
    actionImpl = () => new Promise<ActionResult>((resolve) => (release = resolve));
    const view = setup(true);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'submit-product' }));
    });
    // The product count changes while the action runs (the list refreshes): the prop turns false
    view.rerenderWith(false);
    await act(async () => {
      release({ hasError: false, payload: { id: 'prod-1' } });
    });

    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(renderToastAction().textContent).toBe(VIEW);
  });

  it('on the other side, a false at the press stays without action even if the prop turns true', async () => {
    let release: (value: ActionResult) => void = () => {};
    actionImpl = () => new Promise<ActionResult>((resolve) => (release = resolve));
    const view = setup(false);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'submit-product' }));
    });
    view.rerenderWith(true);
    await act(async () => {
      release({ hasError: false, payload: { id: 'prod-1' } });
    });

    expect(hasNoAction()).toBe(true);
  });

  it('an error result shows the error toast, no success, no action and the dialog stays', async () => {
    actionImpl = async () => ({ hasError: true });
    setup(true);
    await submit();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(closeDialog).not.toHaveBeenCalled();
  });
});
