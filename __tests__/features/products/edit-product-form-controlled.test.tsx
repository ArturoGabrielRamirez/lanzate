/**
 * EditProductForm controlled mode (real form, only the fetch action mocked)
 *
 * Covers:
 * - open=true shows the dialog without a trigger, open=false renders none
 * - a failed or not-found fetch asks the parent to close (onOpenChange(false))
 * - Escape asks the parent to close
 * - uncontrolled use with a trigger still opens on click
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';

let fetchResult: () => Promise<unknown> = () => new Promise(() => {});

mock.module('@/features/products/actions/get-product-for-edit.action', () => ({
  getProductForEditAction: () => fetchResult(),
}));

const { EditProductForm } = await import('@/features/products/components/edit-form/edit-product-form');

afterEach(() => {
  cleanup();
  fetchResult = () => new Promise(() => {});
});

describe('EditProductForm controlled mode', () => {
  it('shows the dialog when open is true, with no trigger', async () => {
    render(<EditProductForm productId="p1" storeId="s1" open onOpenChange={() => {}} />);

    expect(await screen.findByRole('dialog')).not.toBeNull();
  });

  it('renders no dialog when open is false', () => {
    render(<EditProductForm productId="p1" storeId="s1" open={false} onOpenChange={() => {}} />);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks to close when the product is not found', async () => {
    fetchResult = async () => ({ hasError: true });
    const onOpenChange = mock((_open: boolean) => {});
    render(<EditProductForm productId="p1" storeId="s1" open onOpenChange={onOpenChange} />);

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('asks to close when the fetch throws', async () => {
    fetchResult = async () => { throw new Error('boom'); };
    const onOpenChange = mock((_open: boolean) => {});
    render(<EditProductForm productId="p1" storeId="s1" open onOpenChange={onOpenChange} />);

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('asks to close on Escape', async () => {
    const onOpenChange = mock((_open: boolean) => {});
    render(<EditProductForm productId="p1" storeId="s1" open onOpenChange={onOpenChange} />);

    fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' });

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});

describe('EditProductForm uncontrolled mode', () => {
  it('still opens from its trigger', async () => {
    render(<EditProductForm productId="p1" storeId="s1" trigger={<button type="button">Abrir</button>} />);
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));

    expect(await screen.findByRole('dialog')).not.toBeNull();
  });
});
