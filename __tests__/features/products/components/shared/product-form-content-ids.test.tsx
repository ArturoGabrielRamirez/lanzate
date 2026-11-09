/**
 * ProductFormContent — which id each step receives
 *
 * `entityId` is the store when creating and the product when editing. The steps that look things up in
 * the STORE (name check, option name suggestions, branches) must get the store in both cases: with the
 * product id the lookup failed in silence and the suggestions never appeared while editing.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, cleanup } from '@/__tests__/helpers/render-with-intl';

const received: { basicInfo?: Record<string, unknown>; options?: Record<string, unknown> } = {};

mock.module('@/features/products/hooks', () => ({
  useCreateProductContext: () => ({
    step: 1,
    setStep: () => {},
    isStepValid: { 1: true, 2: true, 3: true, 4: true },
    closeDialog: () => {},
  }),
}));
mock.module('@/features/products/components/create-form/steps/index', () => ({
  BasicInfoStep: (props: Record<string, unknown>) => {
    received.basicInfo = props;
    return null;
  },
  OptionsVariantsStep: (props: Record<string, unknown>) => {
    received.options = props;
    return null;
  },
  ConfigurationsStep: () => null,
}));
mock.module('@/features/products/components/create-form/steps/media-step', () => ({ MediaStep: () => null }));

const { ProductFormContent } = await import('@/features/products/components/shared/product-form-content');

afterEach(() => {
  cleanup();
  received.basicInfo = undefined;
  received.options = undefined;
});

const labels = {
  back: 'Anterior',
  next: 'Siguiente',
  submit: 'Guardar',
  submitting: 'Guardando',
  cancel: 'Cancelar',
  exitTooltip: 'Salir',
  destructiveCancel: 'Cancelar',
};

function renderForm(props: { isEditing: boolean; entityId: string; storeId?: string }) {
  // A single section renders just that step, which is all this test needs
  render(
    <ProductFormContent
      {...props}
      sectionStep={3}
      onComplete={async () => {}}
      isSubmitting={false}
      navigationLabels={labels}
      headerComponent={null}
    />,
  );
}

describe('ProductFormContent ids', () => {
  it('editing: the steps get the store for their lookups, and the product to leave out of the name check', () => {
    renderForm({ isEditing: true, entityId: 'product-1', storeId: 'store-1' });

    expect(received.options?.storeId).toBe('store-1');
    expect(received.options?.productId).toBe('product-1');
  });

  it('creating: the entity is the store and there is no product yet', () => {
    renderForm({ isEditing: false, entityId: 'store-1' });

    expect(received.options?.storeId).toBe('store-1');
    expect(received.options?.productId).toBeUndefined();
  });
});
