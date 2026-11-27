/**
 * EditVariantForm — behavior that must not change
 *
 * - a physical variant sends the physical fields (units only when the measure has a value) and
 *   none of the digital ones
 * - a digital variant sends the digital fields and none of the physical ones
 * - the barcode is sent as null when empty
 * - an empty price (it is required) sends nothing
 * - Cancel calls onCancel without sending anything
 * - when the server accepts, onSuccess runs; when it refuses, it does not
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import type { VariantForEdit } from '@/features/products/types/edit-variant-form.types';
import messages from '@/messages/es.json';

setDefaultTimeout(30000);

type Answer = ServerResponse<unknown>;
let updateImpl: () => Promise<Answer> = async () => ({ hasError: false, message: '', payload: null });
const updateVariantAction = mock((variantId: string, storeId: string, data: Record<string, unknown>) => {
  void variantId;
  void storeId;
  void data;
  return updateImpl();
});
mock.module('@/features/products/actions/update-variant.action', () => ({ updateVariantAction }));

mock.module('@/features/global/components/media/camera/barcode-scanner-button', () => ({
  BarcodeScannerButton: () => null,
}));

mock.module('sonner', () => ({
  toast: {
    error: () => {},
    success: () => {},
    warning: () => {},
    promise: (promise: Promise<unknown>, options: { success?: (result: unknown) => unknown; error?: (error: Error) => unknown }) => {
      promise.then((result) => options.success?.(result)).catch((error) => options.error?.(error));
      return promise;
    },
  },
}));

const { EditVariantForm } = await import('@/features/products/components/variant-form/edit-variant-form');

const t = messages.products.editVariant;

const physicalVariant: VariantForEdit = {
  id: 'variant-1',
  sku: 'REM-001',
  price: 100,
  promotionalPrice: null,
  cost: 40,
  barcode: null,
  attributeCombination: 'Rojo / Grande',
  isDigital: false,
  weight: 2,
  weightUnit: 'kg',
  width: null,
  widthUnit: null,
  height: null,
  heightUnit: null,
  depth: null,
  depthUnit: null,
  downloadUrl: null,
  fileName: null,
  fileType: null,
  fileSize: null,
  downloadLimit: null,
};

const digitalVariant: VariantForEdit = {
  ...physicalVariant,
  id: 'variant-2',
  isDigital: true,
  weight: null,
  weightUnit: null,
  downloadUrl: 'https://example.com/file.pdf',
  fileName: 'guia.pdf',
  fileType: 'application/pdf',
  fileSize: 3,
  downloadLimit: 5,
};

const onSuccess = mock(() => {});
const onCancel = mock(() => {});

beforeEach(() => {
  updateImpl = async () => ({ hasError: false, message: '', payload: null });
  updateVariantAction.mockClear();
  onSuccess.mockClear();
  onCancel.mockClear();
});
afterEach(() => cleanup());

function renderForm(variant: VariantForEdit) {
  return render(<EditVariantForm variant={variant} storeId="store-1" onSuccess={onSuccess} onCancel={onCancel} />);
}

describe('EditVariantForm', () => {
  it('physical variant: sends the physical fields (unit only with a value) and no digital ones', async () => {
    const view = renderForm(physicalVariant);

    fireEvent.change(view.getByLabelText(new RegExp(`^${t.skuLabel}`)), { target: { value: 'REM-002' } });
    fireEvent.click(view.getByRole('button', { name: t.saveButton }));

    await waitFor(() => expect(updateVariantAction).toHaveBeenCalledTimes(1));
    const [variantId, storeId, data] = updateVariantAction.mock.calls[0];
    expect(variantId).toBe('variant-1');
    expect(storeId).toBe('store-1');
    expect(data).toEqual({
      sku: 'REM-002',
      price: 100,
      cost: 40,
      barcode: null,
      weight: 2,
      weightUnit: 'kg',
      width: null,
      widthUnit: null,
      height: null,
      heightUnit: null,
      depth: null,
      depthUnit: null,
    });
  });

  it('digital variant: sends the digital fields and no physical ones', async () => {
    const view = renderForm(digitalVariant);

    fireEvent.click(view.getByRole('button', { name: t.saveButton }));

    await waitFor(() => expect(updateVariantAction).toHaveBeenCalledTimes(1));
    const data = updateVariantAction.mock.calls[0][2];
    expect(data).toEqual({
      sku: 'REM-001',
      price: 100,
      cost: 40,
      barcode: null,
      downloadUrl: 'https://example.com/file.pdf',
      fileName: 'guia.pdf',
      fileType: 'application/pdf',
      fileSize: 3,
      downloadLimit: 5,
    });
  });

  it('an empty price (required) sends nothing', async () => {
    const view = renderForm(physicalVariant);

    // react-aria's number input commits its value on blur
    const price = view.getByLabelText(new RegExp(`^${t.priceLabel}`));
    fireEvent.change(price, { target: { value: '' } });
    fireEvent.blur(price);
    fireEvent.click(view.getByRole('button', { name: t.saveButton }));

    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(updateVariantAction).not.toHaveBeenCalled();
  });

  it('Cancel calls onCancel and sends nothing', async () => {
    const view = renderForm(physicalVariant);

    fireEvent.click(view.getByRole('button', { name: t.cancelButton }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(updateVariantAction).not.toHaveBeenCalled();
  });

  it('calls onSuccess when the server accepts', async () => {
    const view = renderForm(physicalVariant);

    fireEvent.click(view.getByRole('button', { name: t.saveButton }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it('does not call onSuccess when the server refuses', async () => {
    updateImpl = async () => ({ hasError: true, message: 'products.errors.generic', payload: null });
    const view = renderForm(physicalVariant);

    fireEvent.click(view.getByRole('button', { name: t.saveButton }));

    await waitFor(() => expect(updateVariantAction).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
