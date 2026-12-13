/**
 * FirstProductCallout (first-time guidance, stage 5: G4)
 *
 * Real: intl, the global Item and Button, the real `@/i18n/navigation` router (the harness gives a
 * router spy). Replaced: CreateProductForm (a stub that shows its props and a button that calls the
 * `onCreated` it received, like the real dialog does after creating the product).
 *
 * Covers: drawn with 0 products, nothing with 1 or more; the button opens the create form with
 * isFirstProduct and the store id; creating the product refreshes the page (router.refresh) so the
 * line goes away by itself.
 */

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { NavigationHarness } from '@/__tests__/helpers/navigation-harness';
import { render } from '@/__tests__/helpers/render-with-intl';
import { Button } from '@/features/global/components/button/button';
import messages from '@/messages/es.json';

import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { ReactNode } from 'react';

type StubProps = { storeId: string; isFirstProduct?: boolean; onCreated?: () => void; trigger?: ReactNode };
const formProps: StubProps[] = [];
mock.module('@/features/products/components/create-form/create-product-form', () => ({
  CreateProductForm: (props: StubProps) => {
    formProps.push(props);
    return (
      <div data-testid="create-product-form" data-first={String(props.isFirstProduct)} data-store={props.storeId}>
        {props.trigger}
        <button type="button" onClick={() => props.onCreated?.()}>
          simulate-created
        </button>
      </div>
    );
  },
}));

const { FirstProductCallout } = await import('@/features/stores/components/first-product-callout');

const refresh = mock(() => {});
const router: AppRouterInstance = {
  back: () => {},
  forward: () => {},
  refresh,
  push: () => {},
  replace: () => {},
  prefetch: () => {},
  bfcacheId: '',
};
const copy = messages.onboarding.guides.firstProduct;

function setup(productCount: number) {
  return render(
    <NavigationHarness router={router} initialPathname="/stores/mi-tienda/operations" onReady={() => {}}>
      <FirstProductCallout storeId="store-1" productCount={productCount} />
    </NavigationHarness>,
  );
}

beforeEach(() => {
  refresh.mockClear();
  formProps.length = 0;
});
afterEach(cleanup);

describe('FirstProductCallout', () => {
  it('with 0 products: title, message and the create button', () => {
    setup(0);
    expect(screen.getByText(copy.title)).toBeTruthy();
    expect(screen.getByText(copy.message)).toBeTruthy();
    expect(screen.getByRole('button', { name: copy.cta })).toBeTruthy();
  });

  it.each([1, 2, 50])('with %i products: draws nothing at all', (count) => {
    const { container } = setup(count);
    expect(container.textContent).toBe('');
    expect(screen.queryByTestId('create-product-form')).toBeNull();
    expect(formProps).toHaveLength(0);
  });

  it('the create form is mounted with the store id and isFirstProduct, and the button is its trigger', () => {
    setup(0);
    const form = screen.getByTestId('create-product-form');
    expect(form.getAttribute('data-first')).toBe('true');
    expect(form.getAttribute('data-store')).toBe('store-1');
    expect(form.contains(screen.getByRole('button', { name: copy.cta }))).toBe(true);
  });

  it('creating the product (onCreated) calls router.refresh once, so the line goes away by itself', () => {
    setup(0);
    expect(refresh).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'simulate-created' }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('the create button is the default-size global Button (no xs, no hand-written classes)', () => {
    setup(0);
    const button = screen.getByRole('button', { name: copy.cta });
    cleanup();
    const { getByRole } = render(
      <>
        <Button>default-ref</Button>
        <Button size="xs">xs-ref</Button>
      </>,
    );
    const defaultClass = getByRole('button', { name: 'default-ref' }).className;
    const xsClass = getByRole('button', { name: 'xs-ref' }).className;
    expect(xsClass).not.toBe(defaultClass);
    expect(button.className).toBe(defaultClass);
  });

  it('re-rendered with productCount 1 (after the refresh) it disappears', () => {
    const view = setup(0);
    expect(screen.getByText(copy.title)).toBeTruthy();
    view.rerender(
      <NavigationHarness router={router} initialPathname="/stores/mi-tienda/operations" onReady={() => {}}>
        <FirstProductCallout storeId="store-1" productCount={1} />
      </NavigationHarness>,
    );
    expect(screen.queryByText(copy.title)).toBeNull();
  });
});
