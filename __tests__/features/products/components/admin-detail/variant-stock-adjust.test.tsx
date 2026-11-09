/**
 * VariantStockAdjust Tests
 *
 * The pencil next to the stock of a variant: only for who can manage stock and only when the
 * variant counts its stock; for a product that tracks expiry it explains and leads to its batches
 * tab instead of adjusting; otherwise it opens the form to add or take out units.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, waitFor, cleanup } from '@/__tests__/helpers/render-with-intl';

const adjustAction = mock(async (_input: { delta: number }, _storeId: string) => ({
  hasError: false,
  payload: { quantity: 12 },
  message: 'ok',
}));
mock.module('@/features/products/actions/adjust-inventory.action', () => ({ adjustInventoryAction: adjustAction }));
mock.module('@/features/products/actions/get-variant-reserved-at-branch.action', () => ({
  getVariantReservedAtBranchAction: async () => ({ hasError: false, payload: 0, message: 'ok' }),
}));
mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async () => ({ hasError: false, payload: { data: [{ id: 'b1', name: 'Principal', isMain: true }] } }),
}));

const { VariantStockAdjust } = await import('@/features/products/components/admin-detail/variant-stock-adjust');

afterEach(() => {
  cleanup();
  adjustAction.mockClear();
});

const baseVariant = {
  id: 'v1',
  sku: 'SKU-1',
  isStockTracked: true,
  tracksExpiry: false,
  inventory: [{ branchId: 'b1', branchName: 'Principal', quantity: 10, lowStockThreshold: 10 }],
};

function renderAdjust(variant = baseVariant, canManageStock = true) {
  return render(
    <VariantStockAdjust variant={variant} storeId="store-1" subdomain="shop" productId="p1" canManageStock={canManageStock}>
      <span>10 uds.</span>
    </VariantStockAdjust>,
  );
}

describe('VariantStockAdjust', () => {
  it('shows the stock and a pencil', () => {
    renderAdjust();

    expect(screen.getByText('10 uds.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Ajustar stock' })).toBeDefined();
  });

  it('has no pencil for who cannot manage stock', () => {
    renderAdjust(baseVariant, false);

    expect(screen.getByText('10 uds.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Ajustar stock' })).toBeNull();
  });

  it('has no pencil for an unlimited variant', () => {
    renderAdjust({ ...baseVariant, isStockTracked: false });

    expect(screen.queryByRole('button', { name: 'Ajustar stock' })).toBeNull();
  });

  describe('explainLocked (the product detail)', () => {
    function renderLocked(variant: typeof baseVariant, canManageStock: boolean, canEdit: boolean) {
      return render(
        <VariantStockAdjust variant={variant} storeId="store-1" subdomain="shop" productId="p1" canManageStock={canManageStock} canEdit={canEdit} explainLocked>
          <span>Ilimitado</span>
        </VariantStockAdjust>,
      );
    }

    it('an unlimited variant gets a grey pencil that explains it and offers to start counting', async () => {
      renderLocked({ ...baseVariant, isStockTracked: false }, true, true);
      fireEvent.click(screen.getByRole('button', { name: 'Stock ilimitado' }));

      expect(await screen.findByText(/no lleva cantidad/)).toBeDefined();
      expect(screen.getByRole('button', { name: 'Ir a editar y contar stock' })).toBeDefined();
      expect(screen.queryByRole('button', { name: 'Guardar ajuste' })).toBeNull();
    });

    it('an unlimited variant only explains when the user cannot edit products', async () => {
      renderLocked({ ...baseVariant, isStockTracked: false }, true, false);
      fireEvent.click(screen.getByRole('button', { name: 'Stock ilimitado' }));

      expect(await screen.findByText(/no lleva cantidad/)).toBeDefined();
      expect(screen.queryByRole('button', { name: 'Ir a editar y contar stock' })).toBeNull();
    });

    it('without permission over stock it explains and offers nothing', async () => {
      renderLocked(baseVariant, false, true);
      fireEvent.click(screen.getByRole('button', { name: 'No podés ajustar el stock' }));

      expect(await screen.findByText(/no tiene permiso para manejar el stock/)).toBeDefined();
      expect(screen.queryByRole('button', { name: 'Ir a editar y contar stock' })).toBeNull();
    });

    it('a counted variant keeps the normal pencil', () => {
      renderLocked(baseVariant, true, true);

      expect(screen.getByRole('button', { name: 'Ajustar stock' })).toBeDefined();
      expect(screen.queryByRole('button', { name: 'Stock ilimitado' })).toBeNull();
    });
  });

  it('for a product that tracks expiry, explains and leads to its batches tab', async () => {
    renderAdjust({ ...baseVariant, tracksExpiry: true });
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar stock' }));

    const link = await screen.findByRole('link', { name: 'Ir a Lotes y Vencimientos' });
    expect(link.getAttribute('href')).toContain('/stores/shop/products/p1?tab=batches');
    // It names the two ways the batches tab has to change the stock, with the names its buttons have
    expect(screen.getByText(/usá «Agregar lote»/)).toBeDefined();
    expect(screen.getByText(/usá «Reportar»/)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Guardar ajuste' })).toBeNull();
  });

  it('opens the form, and only lets save when there are units and enough stock', async () => {
    renderAdjust();
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar stock' }));

    const save = (await screen.findByRole('button', { name: 'Guardar ajuste' })) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    const units = screen.getByLabelText('Unidades');
    fireEvent.change(units, { target: { value: '5' } });
    await waitFor(() => expect((screen.getByRole('button', { name: 'Guardar ajuste' }) as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByText('Pasa de 10 a 15')).toBeDefined();
  });

  it('has a single Cancel in the adjust form: the panel does not add a second close button', async () => {
    renderAdjust();
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar stock' }));
    await screen.findByRole('button', { name: 'Guardar ajuste' });

    expect(screen.getAllByRole('button', { name: 'Cancelar' })).toHaveLength(1);
  });

  it('sends the difference with its sign: units out are negative', async () => {
    renderAdjust();
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar stock' }));
    await screen.findByRole('button', { name: 'Guardar ajuste' });

    fireEvent.click(screen.getByRole('button', { name: /Restar/ }));
    fireEvent.change(screen.getByLabelText('Unidades'), { target: { value: '3' } });
    await waitFor(() => expect((screen.getByRole('button', { name: 'Guardar ajuste' }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar ajuste' }));

    await waitFor(() => expect(adjustAction).toHaveBeenCalledTimes(1));
    expect(adjustAction.mock.calls[0][0].delta).toBe(-3);
    expect(adjustAction.mock.calls[0][1]).toBe('store-1');
  });

  it('does not let take out more units than there are', async () => {
    renderAdjust();
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar stock' }));
    await screen.findByRole('button', { name: 'Guardar ajuste' });

    fireEvent.click(screen.getByRole('button', { name: /Restar/ }));
    fireEvent.change(screen.getByLabelText('Unidades'), { target: { value: '11' } });

    await waitFor(() => expect(screen.getByText('No hay tantas unidades: hay 10')).toBeDefined());
    expect((screen.getByRole('button', { name: 'Guardar ajuste' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
