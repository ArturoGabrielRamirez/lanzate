/**
 * Create-store steps, first-time guidance (stage 3: G2)
 *
 * Step 1 always shows the "main branch" note (t.rich with <b>) and a "?" that opens the compact
 * diagram inline (Collapsible); step 4 shows the branchSetupHint. Real CreateStoreProvider, intl and the inline Collapsible panel.
 */

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { CreateStoreProvider } from '@/features/stores/components/create-store-form/create-store-provider';
import { StoreBasicInfoStep } from '@/features/stores/components/create-store-form/steps/store-basic-info-step';
import { StoreFulfillmentStep } from '@/features/stores/components/create-store-form/steps/store-fulfillment-step';
import en from '@/messages/en.json';
import messages from '@/messages/es.json';

// Radix Collapsible (the inline "?" panel) asks for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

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

  it('the note says the main cash register is optional, in es and en (stage 3b)', () => {
    const { container } = render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    expect(container.textContent).toContain('una caja principal (opcional)');
    expect(note.note).toContain('caja principal (opcional)');
    expect(en.onboarding.guides.storeBranch.note).toContain('main cash register (optional)');
  });

  it('has the "?" button with its accessible name and the diagram is closed at first', () => {
    render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    expect(screen.getByRole('button', { name: note.helpLabel }).getAttribute('aria-expanded')).toBe('false');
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
    expect(screen.getByText(concept.optionalBadge)).toBeTruthy();
    expect(screen.getByText(concept.storeHint)).toBeTruthy();
    expect(screen.getByText(concept.branchHint)).toBeTruthy();
    expect(screen.getByText(concept.registerHint)).toBeTruthy();
    expect(screen.getByRole('button', { name: note.helpLabel }).getAttribute('aria-expanded')).toBe('true');
  });

  it('the "?" closes the diagram again', async () => {
    render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    const button = screen.getByRole('button', { name: note.helpLabel });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByText(concept.store)).toBeTruthy());
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByText(concept.store)).toBeNull());
  });

  it('the opened panel is inline inside the step (no portal), so a dialog cannot clip or trap it away', async () => {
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
