/**
 * Create-store steps, first-time guidance (stage 3: G2)
 *
 * Step 1 always shows the "main branch" note (t.rich with <b>) and a "?" that opens the compact
 * diagram; step 4 shows the branchSetupHint. Real CreateStoreProvider, intl and PopoverDrawer.
 */

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { CreateStoreProvider } from '@/features/stores/components/create-store-form/create-store-provider';
import { StoreBasicInfoStep } from '@/features/stores/components/create-store-form/steps/store-basic-info-step';
import { StoreFulfillmentStep } from '@/features/stores/components/create-store-form/steps/store-fulfillment-step';
import messages from '@/messages/es.json';

afterEach(cleanup);

const note = messages.onboarding.guides.storeBranch;
const concept = messages.onboarding.guides.concept.storeBranch;

describe('StoreBasicInfoStep: main-branch note and "?"', () => {
  it('shows the note with the bold part as <b> and the rest as plain text', () => {
    const { container } = render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    const bold = [...container.querySelectorAll('strong')].find((el) => el.textContent === 'sucursal principal');
    expect(bold).toBeTruthy();
    // No raw tag leaks into the text.
    expect(container.textContent).not.toContain('<b>');
    expect(container.textContent).toContain('Tu tienda arranca con una sucursal principal');
    expect(container.textContent).toContain('una caja principal');
  });

  it('has the "?" button with its accessible name and the diagram is closed at first', () => {
    render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    expect(screen.getByRole('button', { name: note.helpLabel })).toBeTruthy();
    expect(screen.queryByText(concept.store)).toBeNull();
  });

  it('clicking the "?" opens the compact diagram (names, badge and hints)', async () => {
    render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: note.helpLabel }));
    await waitFor(() => expect(screen.getByText(concept.store)).toBeTruthy());
    expect(screen.getByText(concept.branch)).toBeTruthy();
    expect(screen.getByText(concept.register)).toBeTruthy();
    expect(screen.getByText(concept.mainBadge)).toBeTruthy();
    expect(screen.getByText(concept.storeHint)).toBeTruthy();
    expect(screen.getByText(concept.branchHint)).toBeTruthy();
    expect(screen.getByText(concept.registerHint)).toBeTruthy();
  });

  it('the opened panel is inside the step (portal={false}), so a dialog cannot clip or trap it away', async () => {
    const { container } = render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: note.helpLabel }));
    await waitFor(() => expect(screen.getByText(concept.store)).toBeTruthy());
    expect(container.contains(screen.getByText(concept.store))).toBe(true);
  });
});

describe('StoreFulfillmentStep', () => {
  it('shows the branchSetupHint (address and hours can be set later)', () => {
    render(
      <CreateStoreProvider>
        <StoreFulfillmentStep />
      </CreateStoreProvider>,
    );
    expect(screen.getByText(messages.store.create.form.fields.branchSetupHint)).toBeTruthy();
    expect(messages.store.create.form.fields.branchSetupHint).toContain('dirección y los horarios');
  });
});
