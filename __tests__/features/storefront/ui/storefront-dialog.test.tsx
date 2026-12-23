/**
 * StorefrontDialog Tests
 *
 * Verifies the store's dialog: it opens and closes (trigger, X, Escape), is painted with the
 * store's surface and not the app's, has its header, title, body and footer, takes the sizes,
 * and turns into a bottom sheet on a phone with `responsive="drawer-mobile"`.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import {
  StorefrontDialog,
  StorefrontDialogBody,
  StorefrontDialogContent,
  StorefrontDialogDescription,
  StorefrontDialogFooter,
  StorefrontDialogHeader,
  StorefrontDialogTitle,
  StorefrontDialogTrigger,
} from '@/features/storefront/components/ui/storefront-dialog';

afterEach(() => {
  cleanup();
  window.innerWidth = 1400;
});

function Sample({
  open,
  onOpenChange,
  responsive,
  size,
  showClose,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  responsive?: 'default' | 'drawer-mobile';
  size?: 'sm' | 'md' | 'lg' | 'full';
  showClose?: boolean;
}) {
  return (
    <StorefrontDialog open={open} onOpenChange={onOpenChange} responsive={responsive}>
      <StorefrontDialogTrigger>Open terms</StorefrontDialogTrigger>
      <StorefrontDialogContent size={size} showClose={showClose}>
        <StorefrontDialogHeader>
          <StorefrontDialogTitle>Sales terms</StorefrontDialogTitle>
          <StorefrontDialogDescription>Read before buying</StorefrontDialogDescription>
        </StorefrontDialogHeader>
        <StorefrontDialogBody>
          <p>The terms</p>
        </StorefrontDialogBody>
        <StorefrontDialogFooter>
          <button>Accept</button>
        </StorefrontDialogFooter>
      </StorefrontDialogContent>
    </StorefrontDialog>
  );
}

describe('StorefrontDialog', () => {
  it('stays closed until its trigger is pressed', async () => {
    window.innerWidth = 1400;
    render(<Sample />);

    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open terms' }));

    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy());
  });

  it('shows its title, description, body and footer', () => {
    window.innerWidth = 1400;
    render(<Sample open />);

    const dialog = screen.getByRole('dialog', { name: 'Sales terms' });
    expect(dialog.getAttribute('data-slot')).toBe('storefront-dialog-content');
    expect(screen.getByText('Read before buying')).toBeTruthy();
    expect(screen.getByText('The terms')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy();
  });

  it('is painted with the store surface, border and radius, not the app palette', () => {
    window.innerWidth = 1400;
    render(<Sample open />);

    const className = screen.getByRole('dialog').className;
    expect(className).toContain('bg-[var(--sf-bg)]');
    expect(className).toContain('text-[var(--sf-text)]');
    expect(className).toContain('rounded-[var(--sf-radius,0.75rem)]');
    for (const appToken of ['bg-background', 'bg-card', 'text-foreground', 'text-muted-foreground']) {
      expect(className).not.toContain(appToken);
    }
  });

  it('takes the size', () => {
    window.innerWidth = 1400;
    render(<Sample open size="full" />);

    expect(screen.getByRole('dialog').className).toContain('max-w-[calc(100vw-2rem)]');
  });

  it('closes with its X', async () => {
    window.innerWidth = 1400;
    const changes: boolean[] = [];
    render(<Sample open onOpenChange={(value) => changes.push(value)} />);

    fireEvent.click(screen.getByRole('button', { name: /cerrar/i }));

    await waitFor(() => expect(changes).toEqual([false]));
  });

  it('closes with Escape', async () => {
    window.innerWidth = 1400;
    const changes: boolean[] = [];
    render(<Sample open onOpenChange={(value) => changes.push(value)} />);

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    await waitFor(() => expect(changes).toEqual([false]));
  });

  it('can leave out the X', () => {
    window.innerWidth = 1400;
    render(<Sample open showClose={false} />);

    expect(screen.queryByRole('button', { name: /cerrar/i })).toBeNull();
  });

  it('stays a dialog on a wide screen even with drawer-mobile', () => {
    window.innerWidth = 1400;
    render(<Sample open responsive="drawer-mobile" />);

    expect(screen.getByRole('dialog').className).toContain('-translate-x-1/2');
  });

  it('becomes a bottom sheet on a phone with drawer-mobile', async () => {
    window.innerWidth = 500;
    render(<Sample open responsive="drawer-mobile" />);

    await waitFor(() => {
      const sheet = document.querySelector('[data-slot="storefront-dialog-content"]') as HTMLElement;
      expect(sheet.className).toContain('rounded-t-[10px]');
    });
    const sheet = document.querySelector('[data-slot="storefront-dialog-content"]') as HTMLElement;
    expect(sheet.className).toContain('bottom-0');
    expect(sheet.className).toContain('bg-[var(--sf-bg)]');
    expect(sheet.querySelector('[aria-hidden="true"]')).toBeTruthy();
    expect(screen.getByText('Sales terms')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /cerrar/i })).toBeNull();
  });
});
