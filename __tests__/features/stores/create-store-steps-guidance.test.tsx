/**
 * Create-store steps, first-time guidance (stage 3 G2, adjusted in stage 5 round 2)
 *
 * Step 1 has ONE warning Item: "only the name is required" fused with the main branch note (t.rich
 * with <b>), and its "?" opens a nested dialog (StoreBranchHelpDialog) with the store / branch /
 * cash register diagram. Step 4 no longer shows the branchSetupHint (the blue hint says it).
 * Real: CreateStoreProvider, intl, the global Dialog (default desktop mode) and Item.
 */

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';
import { useState } from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));

const { CreateStoreProvider } = await import('@/features/stores/components/create-store-form/create-store-provider');
const { StoreBasicInfoStep } = await import('@/features/stores/components/create-store-form/steps/store-basic-info-step');
const { StoreFulfillmentStep } = await import('@/features/stores/components/create-store-form/steps/store-fulfillment-step');
const { Dialog, DialogContent, DialogTitle, DialogDescription } = await import('@/features/global/components/dialog/dialog');
const en = (await import('@/messages/en.json')).default;
const messages = (await import('@/messages/es.json')).default;

// Radix presence/collapsible ask for requestAnimationFrame, which happy-dom may not provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

afterEach(cleanup);

const note = messages.onboarding.guides.storeBranch;
const concept = messages.onboarding.guides.concept.storeBranch;
const dialogCopy = messages.onboarding.guides.dialog;

/** The step inside a parent dialog, like the real form (the "?" dialog is nested over it). */
function StepInParentDialog() {
  const [open, setOpen] = useState(true);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogTitle>parent-title</DialogTitle>
        <DialogDescription>parent-description</DialogDescription>
        <CreateStoreProvider>
          <StoreBasicInfoStep />
        </CreateStoreProvider>
      </DialogContent>
    </Dialog>
  );
}

describe('StoreBasicInfoStep: one warning with the fused note', () => {
  it('has a single alert: the note, with the bold part as <strong> and no raw tag', () => {
    const { container } = render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    const bold = [...container.querySelectorAll('strong')].find((el) => el.textContent === 'sucursal principal');
    expect(bold).toBeTruthy();
    expect(container.textContent).not.toContain('<b>');
    expect(container.textContent).toContain('Solo el nombre es obligatorio');
    expect(container.textContent).toContain('Tu tienda arranca con una sucursal principal');
    // The note appears once (no second info Item with the same idea)
    expect(container.textContent?.split('Tu tienda arranca').length).toBe(2);
  });

  it('the old steps.basicInfo.description text is gone from the step', () => {
    const { container } = render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    expect(container.textContent).not.toContain('Solo el nombre de la tienda es obligatorio');
  });

  it('the note says the main cash register is optional, in es and en', () => {
    const { container } = render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    expect(container.textContent).toContain('una caja principal (opcional)');
    expect(en.onboarding.guides.storeBranch.note).toContain('main cash register (optional)');
    expect(en.onboarding.guides.storeBranch.note).toContain('Only the name is required');
  });

  it('has the "?" button with its accessible name; the diagram is not drawn at first', () => {
    render(
      <CreateStoreProvider>
        <StoreBasicInfoStep />
      </CreateStoreProvider>,
    );
    expect(screen.getByRole('button', { name: note.helpLabel })).toBeTruthy();
    expect(screen.queryByText(concept.customersTag)).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('StoreBranchHelpDialog (the "?" of step 1)', () => {
  it('clicking the "?" opens a dialog with the title, intro and the storeBranch diagram', async () => {
    render(<StepInParentDialog />);
    fireEvent.click(screen.getByRole('button', { name: note.helpLabel }));
    await waitFor(() => expect(screen.getByText(concept.customersTag)).toBeTruthy());
    expect(screen.getAllByRole('dialog', { hidden: true }).length).toBe(2);
    expect(screen.getByText(concept.branchSubtitle)).toBeTruthy();
    expect(screen.getByText(concept.registerSubtitle)).toBeTruthy();
    expect(screen.getByText(concept.mainBadge)).toBeTruthy();
    expect(screen.getByText(concept.optionalBadge)).toBeTruthy();
    // The tour starts on the store: its hint is the one below the diagram
    expect(screen.getByText(concept.storeHint)).toBeTruthy();
    expect(screen.getByText(messages.onboarding.guides.storeModel.intro)).toBeTruthy();
  });

  it('the diagram is in a portal on top of the form, not inline inside the step', async () => {
    const { container } = render(<StepInParentDialog />);
    fireEvent.click(screen.getByRole('button', { name: note.helpLabel }));
    await waitFor(() => expect(screen.getByText(concept.customersTag)).toBeTruthy());
    expect(container.contains(screen.getByText(concept.customersTag))).toBe(false);
  });

  it('has the "Entendido" button (dialog.close) and it closes only the help', async () => {
    render(<StepInParentDialog />);
    fireEvent.click(screen.getByRole('button', { name: note.helpLabel }));
    await waitFor(() => expect(screen.getByText(concept.customersTag)).toBeTruthy());
    expect(dialogCopy.close).toBe('Entendido');
    fireEvent.click(screen.getByRole('button', { name: dialogCopy.close }));
    await waitFor(() => expect(screen.queryByText(concept.customersTag)).toBeNull());
    // The form's dialog and its step stay
    expect(screen.getByText('parent-title')).toBeTruthy();
    expect(screen.getByRole('button', { name: note.helpLabel })).toBeTruthy();
  });

  it('Esc closes only the help; the parent dialog and the step (with what was typed) stay', async () => {
    render(<StepInParentDialog />);
    const nameInput = screen.getByRole('textbox', { name: /nombre/i }) as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Mi tienda' } });
    fireEvent.click(screen.getByRole('button', { name: note.helpLabel }));
    await waitFor(() => expect(screen.getByText(concept.customersTag)).toBeTruthy());

    fireEvent.keyDown(screen.getByText(concept.customersTag), { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByText(concept.customersTag)).toBeNull());

    expect(screen.getByText('parent-title')).toBeTruthy();
    expect((screen.getByRole('textbox', { name: /nombre/i }) as HTMLInputElement).value).toBe('Mi tienda');
  });
});

describe('StoreFulfillmentStep (step 4)', () => {
  it('no longer shows the branchSetupHint text', () => {
    const { container } = render(
      <CreateStoreProvider>
        <StoreFulfillmentStep />
      </CreateStoreProvider>,
    );
    expect(container.textContent).not.toContain('Podés configurar la dirección y los horarios');
    expect((messages.store.create.form.fields as Record<string, unknown>).branchSetupHint).toBeUndefined();
  });

  it('still shows the blue hint (info) first, and the warning of locked toggles after it', () => {
    const { container } = render(
      <CreateStoreProvider>
        <StoreFulfillmentStep />
      </CreateStoreProvider>,
    );
    const hint = messages.store.create.form.steps.fulfillment.hint;
    expect(container.textContent).toContain(hint);
    const text = container.textContent ?? '';
    const warningMarker = messages.store.create.form.fulfillment.atLeastOne;
    if (warningMarker && text.includes(warningMarker)) {
      expect(text.indexOf(hint)).toBeLessThan(text.indexOf(warningMarker));
    }
  });
});
