/**
 * CreateProductDialogHeader (first-time guidance, stage 4: G3)
 *
 * Real: intl, the create-product provider (the step is set through its context), the dialog shell
 * and the inline Collapsible panel. Covers: the title of step 3 is "¿Cómo lo vendés?"; the "?" toggle
 * is there only in step 3 and opens an inline panel with two tabs (simple product / with variants), has
 * no tooltip of its own; `helpOpen` / `onHelpOpenChange` controlled, and uncontrolled without them; the
 * other steps keep their titles.
 */

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';
import { useEffect, useState } from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';
import { Dialog } from '@/features/global/components/dialog/dialog';
import { CreateProductDialogHeader } from '@/features/products/components/create-form/create-product-dialog-header';
import {
  CreateProductProvider,
  useCreateProductContext,
} from '@/features/products/components/create-form/create-product-provider';
import messages from '@/messages/es.json';

// Radix Collapsible asks for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));

afterEach(cleanup);

const header = messages.products.create.dialogHeader;
const help = messages.onboarding.guides.productModel.helpLabel;
const concept = messages.onboarding.guides.concept.productVariants;
const simple = messages.onboarding.guides.concept.productSimple;
const model = messages.onboarding.guides.productModel;

function GoTo({ step }: { step: number }) {
  const { setStep } = useCreateProductContext();
  useEffect(() => setStep(step), [setStep, step]);
  return null;
}

function setup(step: number, headerProps: Parameters<typeof CreateProductDialogHeader>[0] = {}) {
  return render(
    <CreateProductProvider>
      <GoTo step={step} />
      <Dialog open>
        <CreateProductDialogHeader {...headerProps} />
      </Dialog>
    </CreateProductProvider>,
  );
}

describe('title and subtitle per step', () => {
  it.each([
    [1, header['1']],
    [2, header['2']],
    [3, header['3']],
    [4, header['4']],
  ])('step %i shows its title and subtitle', async (step, texts) => {
    setup(step);
    await waitFor(() => expect(screen.getByText(texts.title)).toBeTruthy());
    expect(screen.getByText(texts.subtitle)).toBeTruthy();
  });

  it('the title of step 3 is "¿Cómo lo vendés?"', async () => {
    setup(3);
    await waitFor(() => expect(screen.getByText('¿Cómo lo vendés?')).toBeTruthy());
  });
});

describe('the "?" of the variants step', () => {
  it('is there only in step 3', async () => {
    setup(3);
    await waitFor(() => expect(screen.getByRole('button', { name: help })).toBeTruthy());
  });

  it.each([1, 2, 4])('is not there in step %i', async (step) => {
    setup(step);
    await waitFor(() => expect(screen.getByText(header[String(step) as '1'].title)).toBeTruthy());
    expect(screen.queryByRole('button', { name: help })).toBeNull();
  });

  it('is closed at first and, when clicked, opens an inline panel with the two tabs', async () => {
    const { container } = setup(3);
    const button = await screen.findByRole('button', { name: help });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('tablist')).toBeNull();

    fireEvent.click(button);

    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('tab', { name: model.tabSimple })).toBeTruthy();
    expect(screen.getByRole('tab', { name: model.tabVariants })).toBeTruthy();
    // inline: rendered in place inside the header, not in a portal a dialog could clip away
    expect(container.contains(screen.getByRole('tablist'))).toBe(true);
  });

  it('the panel starts on the simple product tab and the other tab shows the variants diagram', async () => {
    setup(3);
    fireEvent.click(await screen.findByRole('button', { name: help }));
    await waitFor(() => expect(screen.getByText(simple.product)).toBeTruthy());
    expect(screen.queryByText(concept.product)).toBeNull();

    fireEvent.mouseDown(screen.getByRole('tab', { name: model.tabVariants }), { button: 0 });

    await waitFor(() => expect(screen.getByText(concept.product)).toBeTruthy());
    for (const label of [concept.variantsBadge, concept.variant1.name, concept.variant2.name, concept.variant3.name, concept.productHint]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.queryByText(simple.product)).toBeNull();
  });

  it('the toggle closes the panel again', async () => {
    setup(3);
    const button = await screen.findByRole('button', { name: help });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('the panel is capped to 30dvh and scrolls', async () => {
    setup(3);
    fireEvent.click(await screen.findByRole('button', { name: help }));
    const tablist = await screen.findByRole('tablist');
    expect(tablist.closest('.max-h-\\[30dvh\\]')).toBeTruthy();
    expect(tablist.closest('.overflow-y-auto')).toBeTruthy();
  });

  it('has no tooltip of its own (only the accessible name)', async () => {
    setup(3);
    const button = await screen.findByRole('button', { name: help });
    expect(button.getAttribute('title')).toBeNull();
    fireEvent.focus(button);
    fireEvent.pointerEnter(button);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('step 1 still shows the status badge and step 3 does not', async () => {
    const { unmount } = setup(1);
    await waitFor(() => expect(screen.getByText(messages.products.status.active)).toBeTruthy());
    unmount();
    setup(3);
    await screen.findByRole('button', { name: help });
    expect(screen.queryByText(messages.products.status.active)).toBeNull();
  });
});

describe('the open state of the "?" panel', () => {
  it('controlled: helpOpen=true shows the panel and helpOpen=false hides it', async () => {
    const { unmount } = setup(3, { helpOpen: true, onHelpOpenChange: () => {} });
    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());
    expect(screen.getByRole('button', { name: help }).getAttribute('aria-expanded')).toBe('true');
    unmount();

    setup(3, { helpOpen: false, onHelpOpenChange: () => {} });
    const button = await screen.findByRole('button', { name: help });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('controlled: clicking the toggle calls onHelpOpenChange with the next value and does not open by itself', async () => {
    const onHelpOpenChange = mock((_open: boolean) => {});
    setup(3, { helpOpen: false, onHelpOpenChange });
    fireEvent.click(await screen.findByRole('button', { name: help }));
    expect(onHelpOpenChange).toHaveBeenCalledTimes(1);
    expect(onHelpOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('controlled: clicking the toggle of an open panel asks to close it', async () => {
    const onHelpOpenChange = mock((_open: boolean) => {});
    setup(3, { helpOpen: true, onHelpOpenChange });
    fireEvent.click(await screen.findByRole('button', { name: help }));
    expect(onHelpOpenChange).toHaveBeenCalledWith(false);
  });

  it('controlled by a parent state: toggle opens and closes', async () => {
    function Parent() {
      const [open, setOpen] = useState(false);
      return <CreateProductDialogHeader helpOpen={open} onHelpOpenChange={setOpen} />;
    }
    render(
      <CreateProductProvider>
        <GoTo step={3} />
        <Dialog open>
          <Parent />
        </Dialog>
      </CreateProductProvider>,
    );
    const button = await screen.findByRole('button', { name: help });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());
  });

  it('without props it works on its own', async () => {
    setup(3);
    const button = await screen.findByRole('button', { name: help });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());
  });

  it('without props the panel closes when the step changes (and is closed when coming back to 3)', async () => {
    function GoToOnce({ step }: { step: number }) {
      const { setStep } = useCreateProductContext();
      // eslint-disable-next-line react-hooks/exhaustive-deps
      useEffect(() => setStep(step), []);
      return null;
    }
    function Stepper() {
      const { setStep } = useCreateProductContext();
      return (
        <>
          <button type="button" onClick={() => setStep(2)}>to-2</button>
          <button type="button" onClick={() => setStep(3)}>to-3</button>
        </>
      );
    }
    render(
      <CreateProductProvider>
        <GoToOnce step={3} />
        <Dialog open>
          <Stepper />
          <CreateProductDialogHeader />
        </Dialog>
      </CreateProductProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: help }));
    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'to-2' }));
    await waitFor(() => expect(screen.getByText(header['2'].title)).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'to-3' }));
    const button = await screen.findByRole('button', { name: help });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});
