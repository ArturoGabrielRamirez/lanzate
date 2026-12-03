/**
 * PaymentsAccordionProvider (settings reorganization, stage 6a)
 *
 * `initialSection` defaults to "payment"; "shipping" (and "minimums") open that section first.
 * `toggle` still opens / closes as before.
 */

import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';
import { useContext } from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';
import { PaymentsAccordionContext } from '@/features/stores/contexts/payments-accordion-context';
import { PaymentsAccordionProvider } from '@/features/stores/providers/payments-accordion-provider';

function Probe() {
  const ctx = useContext(PaymentsAccordionContext);
  return (
    <div>
      <span data-testid="expanded">{String(ctx?.expanded)}</span>
      <button type="button" onClick={() => ctx?.toggle('shipping')}>
        toggle-shipping
      </button>
      <button type="button" onClick={() => ctx?.toggle('payment')}>
        toggle-payment
      </button>
    </div>
  );
}

afterEach(cleanup);

describe('PaymentsAccordionProvider', () => {
  it('without initialSection opens "payment"', () => {
    const view = render(
      <PaymentsAccordionProvider>
        <Probe />
      </PaymentsAccordionProvider>,
    );
    expect(view.getByTestId('expanded').textContent).toBe('payment');
  });

  it('initialSection="shipping" opens shipping', () => {
    const view = render(
      <PaymentsAccordionProvider initialSection="shipping">
        <Probe />
      </PaymentsAccordionProvider>,
    );
    expect(view.getByTestId('expanded').textContent).toBe('shipping');
  });

  it('initialSection="minimums" opens minimums', () => {
    const view = render(
      <PaymentsAccordionProvider initialSection="minimums">
        <Probe />
      </PaymentsAccordionProvider>,
    );
    expect(view.getByTestId('expanded').textContent).toBe('minimums');
  });

  it('toggle closes the open section and opens another one', () => {
    const view = render(
      <PaymentsAccordionProvider initialSection="shipping">
        <Probe />
      </PaymentsAccordionProvider>,
    );
    fireEvent.click(view.getByText('toggle-shipping'));
    expect(view.getByTestId('expanded').textContent).toBe('null');
    fireEvent.click(view.getByText('toggle-payment'));
    expect(view.getByTestId('expanded').textContent).toBe('payment');
  });
});
