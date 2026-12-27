/**
 * StorefrontSheet Tests
 *
 * Verifies the store's side panel: it opens from its trigger, is painted with the store's surface
 * (not the app's), sits on the chosen side, shows its title and closes with its X and Escape.
 */

import { afterEach, describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import {
  StorefrontSheet,
  StorefrontSheetContent,
  StorefrontSheetDescription,
  StorefrontSheetHeader,
  StorefrontSheetTitle,
  StorefrontSheetTrigger,
} from '@/features/storefront/components/ui/storefront-sheet';
import { STOREFRONT_BORDER_COLOR, STOREFRONT_TEXT_COLOR } from '@/features/storefront/constants/storefront-ui.constants';

afterEach(cleanup);

function Sample({
  open,
  onOpenChange,
  side,
  showClose,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: 'top' | 'right' | 'bottom' | 'left';
  showClose?: boolean;
}) {
  return (
    <StorefrontSheet open={open} onOpenChange={onOpenChange}>
      <StorefrontSheetTrigger>Open cart</StorefrontSheetTrigger>
      <StorefrontSheetContent side={side} showClose={showClose}>
        <StorefrontSheetHeader>
          <StorefrontSheetTitle>Your cart</StorefrontSheetTitle>
          <StorefrontSheetDescription>2 items</StorefrontSheetDescription>
        </StorefrontSheetHeader>
        <p>Items</p>
      </StorefrontSheetContent>
    </StorefrontSheet>
  );
}

describe('StorefrontSheet', () => {
  it('stays closed until its trigger is pressed', async () => {
    render(<Sample />);

    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open cart' }));

    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Your cart' })).toBeTruthy());
  });

  it('is painted with the store surface, not the app palette', () => {
    render(<Sample open />);

    const sheet = screen.getByRole('dialog');
    expect(sheet.getAttribute('data-slot')).toBe('storefront-sheet-content');
    expect(sheet.className).toContain('bg-[var(--sf-bg)]');
    expect(sheet.className).toContain('text-[var(--sf-text)]');
    expect(sheet.className).not.toContain('bg-background');
    expect(screen.getByText('Your cart').style.color).toBe(STOREFRONT_TEXT_COLOR);
  });

  it('sits on the right by default and on the side asked', () => {
    const { unmount } = render(<Sample open />);
    expect(screen.getByRole('dialog').className).toContain('right-0');
    unmount();

    render(<Sample open side="left" />);
    expect(screen.getByRole('dialog').className).toContain('left-0');
  });

  it('draws the header border with the store hairline', () => {
    render(<Sample open />);

    const header = document.querySelector('[data-slot="storefront-sheet-header"]') as HTMLElement;
    const html = renderToStaticMarkup(
      <StorefrontSheetHeader>
        <span>x</span>
      </StorefrontSheetHeader>,
    );
    expect(header).toBeTruthy();
    expect(html).toContain(`border-color:${STOREFRONT_BORDER_COLOR}`);
  });

  it('closes with its X and with Escape', async () => {
    const changes: boolean[] = [];
    render(<Sample open onOpenChange={(value) => changes.push(value)} />);

    fireEvent.click(screen.getByRole('button', { name: /cerrar/i }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    await waitFor(() => expect(changes.length).toBeGreaterThanOrEqual(2));
    expect(changes.every((value) => value === false)).toBe(true);
  });

  it('can leave out the X', () => {
    render(<Sample open showClose={false} />);

    expect(screen.queryByRole('button', { name: /cerrar/i })).toBeNull();
  });
});
