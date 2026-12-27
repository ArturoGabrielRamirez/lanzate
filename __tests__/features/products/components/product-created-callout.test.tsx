/**
 * ProductCreatedCallout (first-time guidance, stage 4: G3)
 * Real: intl, the guide manager, OnboardingUserContext, the flag (localStorage plus memory) and ListBanner.
 * Covers: shown for the store's only product while the flag is not set; the dismiss sets the flag and hides it;
 * not shown with the flag set or when it is not the first product; no user id yet, nothing.
 */

import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { clearOnboardingCompleted, isOnboardingCompleted, markOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import en from '@/messages/en.json';
import messages from '@/messages/es.json';

import type { ReactNode } from 'react';

// The real EditProductForm needs its server data and a heavy dialog: it is replaced by a marker that exposes
// the props the callout gives it and opens ("form-open") when its trigger is clicked, like the real one does.
type FormProps = { productId: string; storeId: string; subdomain: string; canManageStock: boolean; section?: number; trigger?: ReactNode };
function EditProductForm(props: FormProps) {
  const [open, setOpen] = useState(false);
  return (
    <div data-testid="edit-form" data-section={props.section} data-product={props.productId} data-store={props.storeId} data-subdomain={props.subdomain} data-stock={String(props.canManageStock)}>
      <span onClick={() => setOpen(true)}>{props.trigger}</span>
      {open && <div data-testid="form-open" />}
    </div>
  );
}
mock.module('@/features/products/components/edit-form/edit-product-form', () => ({ EditProductForm }));
const { ProductCreatedCallout } = await import('@/features/products/components/guides/product-created-callout');

const USER = 'user-created-callout';
const FLAG = guideStorageId(GUIDE_IDS.productCreatedCallout);
const copy = messages.onboarding.guides.productCreated;

type Extra = Partial<React.ComponentProps<typeof ProductCreatedCallout>>;
const full: Extra = { productId: 'prod-1', storeId: 'store-1', subdomain: 'mi-tienda', canEdit: true, canManageStock: true };

function tree(isFirstProduct: boolean, userId: string, extra: Extra) {
  return (
    <OnboardingUserContext.Provider value={{ userId, hasAnyStore: true, hasOwnStore: true, isRecentAccount: true }}>
      <GuideManagerProvider>
        <ProductCreatedCallout isFirstProduct={isFirstProduct} productId="prod-1" storeId="" subdomain="mi-tienda" {...extra} />
      </GuideManagerProvider>
    </OnboardingUserContext.Provider>
  );
}

function setup(isFirstProduct: boolean, userId = USER, extra: Extra = {}) {
  return render(tree(isFirstProduct, userId, extra));
}

beforeEach(() => {
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});

describe('ProductCreatedCallout', () => {
  it('shows the banner (title and message) for the first product when the flag is not set', () => {
    setup(true);
    expect(screen.getByText(copy.title)).toBeTruthy();
    expect(screen.getByText(copy.message)).toBeTruthy();
    // Showing it does not set the flag: only closing counts
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });

  it('is not shown when it is not the first product (2 or more products)', () => {
    setup(false);
    expect(screen.queryByText(copy.title)).toBeNull();
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });

  it('is not shown when the flag is already set', () => {
    markOnboardingCompleted(FLAG, USER);
    setup(true);
    expect(screen.queryByText(copy.title)).toBeNull();
  });

  it('is not shown without a user id (nothing flickers before the account is known)', () => {
    setup(true, '');
    expect(screen.queryByText(copy.title)).toBeNull();
  });

  it('the dismiss button sets the flag and hides the banner', () => {
    setup(true);
    const dismiss = screen.getAllByRole('button')[0];
    expect(screen.getAllByRole('button')).toHaveLength(1);

    act(() => {
      fireEvent.click(dismiss);
    });

    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
    expect(screen.queryByText(copy.title)).toBeNull();
  });

  it('after dismissing it does not come back on a new mount', () => {
    const first = setup(true);
    act(() => {
      fireEvent.click(screen.getByRole('button'));
    });
    first.unmount();

    setup(true);
    expect(screen.queryByText(copy.title)).toBeNull();
  });

  it('uses its own flag, separate from the dialog card (the dialog one does not hide it)', () => {
    markOnboardingCompleted(guideStorageId(GUIDE_IDS.productModelDialog), USER);
    setup(true);
    expect(screen.getByText(copy.title)).toBeTruthy();
    clearOnboardingCompleted(guideStorageId(GUIDE_IDS.productModelDialog), USER);
  });
});

describe('ProductCreatedCallout "Agregar variantes" action', () => {
  const addVariants = () => screen.queryByRole('button', { name: copy.addVariantsAction });

  it('with canEdit and storeId shows the action and mounts the form on the variants step (3) with the props', () => {
    setup(true, USER, full);
    expect(addVariants()).toBeTruthy();
    const form = screen.getByTestId('edit-form');
    expect(form.getAttribute('data-section')).toBe('3');
    expect(form.getAttribute('data-product')).toBe('prod-1');
    expect(form.getAttribute('data-store')).toBe('store-1');
    expect(form.getAttribute('data-subdomain')).toBe('mi-tienda');
    expect(form.getAttribute('data-stock')).toBe('true');
    expect(screen.queryByTestId('form-open')).toBeNull();
  });

  it('passes canManageStock=false on to the form', () => {
    setup(true, USER, { ...full, canManageStock: false });
    expect(screen.getByTestId('edit-form').getAttribute('data-stock')).toBe('false');
  });

  it('clicking the action clicks the hidden trigger and opens the edit form', () => {
    setup(true, USER, full);
    act(() => {
      fireEvent.click(addVariants()!);
    });
    expect(screen.getByTestId('form-open')).toBeTruthy();
  });

  it('the hidden trigger is not a visible or focusable button of the page', () => {
    const { container } = setup(true, USER, full);
    const trigger = container.querySelector('[data-testid="edit-form"] button') as HTMLButtonElement;
    expect(trigger.hidden).toBe(true);
    expect(trigger.tabIndex).toBe(-1);
  });

  it('without canEdit: no action and no form (the notice itself still shows)', () => {
    setup(true, USER, { ...full, canEdit: false });
    expect(screen.getByText(copy.title)).toBeTruthy();
    expect(addVariants()).toBeNull();
    expect(screen.queryByTestId('edit-form')).toBeNull();
  });

  it('canEdit defaults to false: no action and no form', () => {
    setup(true, USER, { storeId: 'store-1' });
    expect(addVariants()).toBeNull();
    expect(screen.queryByTestId('edit-form')).toBeNull();
  });

  it('without storeId (empty): no action and no form', () => {
    setup(true, USER, { ...full, storeId: '' });
    expect(screen.getByText(copy.title)).toBeTruthy();
    expect(addVariants()).toBeNull();
    expect(screen.queryByTestId('edit-form')).toBeNull();
  });

  it('with storeId undefined: no action and no form', () => {
    setup(true, USER, { ...full, storeId: undefined } as Extra);
    expect(addVariants()).toBeNull();
    expect(screen.queryByTestId('edit-form')).toBeNull();
  });

  it('when the banner is not shown (not first product) the form is not mounted either', () => {
    setup(false, USER, full);
    expect(screen.queryByTestId('edit-form')).toBeNull();
  });

  it('after dismissing, the form goes away with the banner', () => {
    setup(true, USER, full);
    act(() => {
      fireEvent.click(screen.getAllByRole('button').find((b) => b !== addVariants() && !b.hidden)!);
    });
    expect(screen.queryByText(copy.title)).toBeNull();
    expect(screen.queryByTestId('edit-form')).toBeNull();
  });
});

describe('ProductCreatedCallout texts', () => {
  it('es: the new message says the product already has its variant', () => {
    setup(true, USER, full);
    expect(screen.getByText(/Este producto ya tiene la suya; podés sumar más cuando quieras\./)).toBeTruthy();
  });

  it('en: title, message and action show in English', () => {
    const c = en.onboarding.guides.productCreated;
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {tree(true, USER, full)}
      </NextIntlClientProvider>,
    );
    expect(screen.getByText(c.title)).toBeTruthy();
    expect(screen.getByText(c.message)).toBeTruthy();
    expect(c.message).toContain('This product already has its own');
    expect(screen.getByRole('button', { name: c.addVariantsAction })).toBeTruthy();
  });

  it('es and en have the same productCreated keys, all non-empty', () => {
    const esKeys = Object.keys(messages.onboarding.guides.productCreated).sort();
    const enKeys = Object.keys(en.onboarding.guides.productCreated).sort();
    expect(enKeys).toEqual(esKeys);
    expect(esKeys).toContain('addVariantsAction');
    for (const k of esKeys) {
      expect((messages.onboarding.guides.productCreated as Record<string, string>)[k].length).toBeGreaterThan(0);
      expect((en.onboarding.guides.productCreated as Record<string, string>)[k].length).toBeGreaterThan(0);
    }
  });
});
