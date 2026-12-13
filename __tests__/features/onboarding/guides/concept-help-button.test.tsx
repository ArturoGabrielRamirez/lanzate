/**
 * ConceptHelpToggle + ConceptHelpPanel (first-time guidance, stages 3 and 4)
 * The "?" is a toggle that opens an inline panel inside a Collapsible (no popover): it opens and closes,
 * reflects aria-expanded, the panel is capped at 30dvh and scrolls, and it draws one diagram
 * (storeBranch) or the two tabs of product vs variant (productModel). Controlled and uncontrolled.
 */

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';
import { useState } from 'react';

import { render } from '@/__tests__/helpers/render-with-intl';
import { ConceptHelpPanel, ConceptHelpToggle } from '@/features/onboarding/guides/components/concept-help-button';
import type { ConceptHelpVariant } from '@/features/onboarding/guides/types/guides.types';
import { Collapsible } from '@/features/shadcn/components/ui/collapsible';
import messages from '@/messages/es.json';


// Radix Collapsible asks for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

afterEach(cleanup);

const LABEL = 'Qué es esto';
const branch = messages.onboarding.guides.concept.storeBranch;
const model = messages.onboarding.guides.productModel;
const simple = messages.onboarding.guides.concept.productSimple;

function setup(variant: ConceptHelpVariant, rootProps: Record<string, unknown> = {}) {
  return render(
    <Collapsible {...rootProps}>
      <ConceptHelpToggle label={LABEL} />
      <ConceptHelpPanel variant={variant} />
    </Collapsible>,
  );
}

const toggle = () => screen.getByRole('button', { name: LABEL });

describe('ConceptHelpToggle', () => {
  it('is a button with the accessible name and aria-expanded=false at first; no tooltip', () => {
    setup('storeBranch');
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(toggle().getAttribute('type')).toBe('button');
    expect(toggle().getAttribute('title')).toBeNull();
    expect(screen.queryByText(branch.branch)).toBeNull();
  });

  it('opens the panel and closes it again, with aria-expanded following', async () => {
    setup('storeBranch');
    fireEvent.click(toggle());
    await waitFor(() => expect(screen.getByText(branch.branch)).toBeTruthy());
    expect(toggle().getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(toggle());
    await waitFor(() => expect(screen.queryByText(branch.branch)).toBeNull());
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });

  it('controlled: the parent decides, the toggle only asks', () => {
    const onOpenChange = mock((_open: boolean) => {});
    setup('storeBranch', { open: false, onOpenChange });
    fireEvent.click(toggle());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });

  it('controlled by state (as the create-product form does)', async () => {
    function Parent() {
      const [open, setOpen] = useState(false);
      return (
        <Collapsible open={open} onOpenChange={setOpen}>
          <ConceptHelpToggle label={LABEL} />
          <ConceptHelpPanel variant="storeBranch" />
        </Collapsible>
      );
    }
    render(<Parent />);
    fireEvent.click(toggle());
    await waitFor(() => expect(screen.getByText(branch.branch)).toBeTruthy());
    fireEvent.click(toggle());
    await waitFor(() => expect(screen.queryByText(branch.branch)).toBeNull());
  });
});

describe('ConceptHelpPanel', () => {
  it('storeBranch: one diagram (store, branch, register), no tabs', async () => {
    setup('storeBranch', { defaultOpen: true });
    await waitFor(() => expect(screen.getByText(branch.customersTag)).toBeTruthy());
    expect(screen.getByText(branch.branchSubtitle)).toBeTruthy();
    expect(screen.getByText(branch.registerSubtitle)).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('storeBranch: the store model diagram, with "Principal", "Opcional", the six spots and the hint below', async () => {
    setup('storeBranch', { defaultOpen: true });
    await waitFor(() => expect(screen.getByText(branch.customersTag)).toBeTruthy());
    for (const label of [branch.storeUrl, branch.mainBadge, branch.optionalBadge, branch.storeHint]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    for (const item of Object.values(branch.items)) expect(screen.getByText(item.name)).toBeTruthy();
  });

  it('storeBranch is capped at 30dvh and scrolls too (the register can sit below the first view on short screens)', async () => {
    setup('storeBranch', { defaultOpen: true });
    const box = (await screen.findByText(branch.registerSubtitle)).closest('.max-h-\\[30dvh\\]');
    expect(box).toBeTruthy();
    expect(box?.classList.contains('overflow-y-auto')).toBe(true);
    expect(box?.classList.contains('min-w-0')).toBe(true);
  });

  it('productModel: the two tabs, simple first', async () => {
    setup('productModel', { defaultOpen: true });
    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());
    expect(screen.getByRole('tab', { name: model.tabSimple }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: model.tabVariants })).toBeTruthy();
    expect(screen.getByText(simple.product)).toBeTruthy();
  });

  it('is capped at 30dvh and scrolls (short screens)', async () => {
    setup('productModel', { defaultOpen: true });
    const tablist = await screen.findByRole('tablist');
    const box = tablist.closest('.max-h-\\[30dvh\\]');
    expect(box).toBeTruthy();
    expect(box?.classList.contains('overflow-y-auto')).toBe(true);
    expect(box?.classList.contains('min-w-0')).toBe(true);
  });

  it('renders inline, in the same place as the toggle (no portal)', async () => {
    const { container } = setup('storeBranch', { defaultOpen: true });
    await waitFor(() => expect(screen.getByText(branch.customersTag)).toBeTruthy());
    expect(container.contains(screen.getByText(branch.customersTag))).toBe(true);
  });

  it('draws nothing while closed', () => {
    setup('productModel');
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});
