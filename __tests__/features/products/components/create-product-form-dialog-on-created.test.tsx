/**
 * CreateProductForm / CreateProductFormDialog: optional `onCreated` (first-time guidance, stage 5: G4)
 *
 * The dialog passes the form its own `onCreated`, which marks the images as saved and then calls the
 * `onCreated` of whoever mounted it (FirstProductCallout uses it to refresh the page). Without the prop
 * nothing breaks. Real: intl, the create-product provider, CreateProductForm, the dialog shell.
 * Replaced: `next/dynamic` (it loads the stubbed loaders) and the loaders of the phases (the method screen
 * has a "manual" button, the form a button that calls the `onCreated` it received).
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { useEffect, useState } from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';

globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
mock.module('@/features/products/actions/lookup-barcode.action', () => ({
  lookupBarcodeAction: async () => ({ hasError: true }),
}));

// dynamic(loader) -> a component that runs the loader (it resolves to the phase component) and draws it
mock.module('next/dynamic', () => ({
  default: (loader: () => Promise<React.ComponentType<never>>) =>
    function Loaded(props: Record<string, unknown>) {
      const [Component, setComponent] = useState<React.ComponentType<Record<string, unknown>> | null>(null);
      useEffect(() => {
        void loader().then((resolved) => setComponent(() => resolved as unknown as React.ComponentType<Record<string, unknown>>));
      }, []);
      return Component ? <Component {...props} /> : null;
    },
}));

const formProps: Array<{ isFirstProduct?: boolean }> = [];
const stub = (name: string, component: React.ComponentType<never>) => Promise.resolve({ [name]: component });
mock.module('@/features/products/utils/preload-product-forms', () => ({
  preloadCreateProductDialog: () => {},
  preloadEditProductDialog: () => {},
  loadMethodSelectionContent: () =>
    stub('CreateProductMethodSelectionContent', ((props: { onContinue: (method: string) => void }) => (
      <button type="button" onClick={() => props.onContinue('manual')}>
        pick-manual
      </button>
    )) as never),
  loadCreateProductFormContent: () =>
    stub('CreateProductFormContent', ((props: { onCreated?: () => void; isFirstProduct?: boolean }) => {
      formProps.push({ isFirstProduct: props.isFirstProduct });
      return (
        <button type="button" onClick={() => props.onCreated?.()}>
          form-created
        </button>
      );
    }) as never),
  loadScanProductContent: () => stub('ScanProductContent', (() => null) as never),
  loadAiCreateProductContent: () => stub('AiCreateProductContent', (() => null) as never),
  loadProductImportContent: () => stub('ProductImportContent', (() => null) as never),
  loadBarcodeScannerDialog: () => stub('BarcodeScannerDialog', (() => null) as never),
  loadBarcodeManualEntryDialog: () => stub('BarcodeManualEntryDialog', (() => null) as never),
}));

const { CreateProductForm } = await import('@/features/products/components/create-form/create-product-form');

const onCreated = mock(() => {});

async function openUntilForm(props: { onCreated?: () => void; isFirstProduct?: boolean }) {
  render(<CreateProductForm storeId="store-1" trigger={<button type="button">abrir-crear</button>} {...props} />);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'abrir-crear' }));
  });
  const manual = await waitFor(() => screen.getByRole('button', { name: 'pick-manual' }));
  await act(async () => {
    fireEvent.click(manual);
  });
  return waitFor(() => screen.getByRole('button', { name: 'form-created' }));
}

beforeEach(() => {
  onCreated.mockClear();
  formProps.length = 0;
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('CreateProductForm onCreated', () => {
  it('when the form reports the product created, the onCreated of the caller is called once', async () => {
    const created = await openUntilForm({ onCreated });
    expect(onCreated).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(created);
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it('without onCreated (add-product-button-gate, the toolbar) creating the product does not throw', async () => {
    const created = await openUntilForm({});
    await act(async () => {
      fireEvent.click(created);
    });
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('isFirstProduct still reaches the form together with onCreated (no user: the first-product guide is not eligible)', async () => {
    const created = await openUntilForm({ onCreated, isFirstProduct: true });
    expect(formProps[formProps.length - 1].isFirstProduct).toBe(true);
    await act(async () => {
      fireEvent.click(created);
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });
});
