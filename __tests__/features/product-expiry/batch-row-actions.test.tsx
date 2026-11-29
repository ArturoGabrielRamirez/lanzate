/**
 * BatchRowActions, BatchReportChip and BatchReportHint Tests
 *
 * What the person can do with a batch is a button in its row ("Reportar" for any active batch with
 * no pending report, "Revisar y aprobar" for who can approve a pending one), the
 * menu keeps the rest and is not drawn when it would be empty, and everything is offered only to
 * who has the permission: reporting needs `can_manage_stock`, approving needs
 * `can_approve_batch_adjustments`. The chip says a report is pending; the hint explains the next
 * step on a phone.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, cleanup, fireEvent } from '@/__tests__/helpers/render-with-intl';

const dialog = () => null;
mock.module('@/features/product-expiry/components/report-batch-dialog', () => ({ ReportBatchDialog: dialog }));
mock.module('@/features/product-expiry/components/resolve-batch-hold-dialog', () => ({ ResolveBatchHoldDialog: dialog }));
mock.module('@/features/product-expiry/components/view-adjustment-dialog', () => ({ ViewAdjustmentDialog: dialog }));
mock.module('@/features/product-expiry/components/renewal-approval-dialog', () => ({ RenewalApprovalDialog: dialog }));
mock.module('@/features/product-expiry/components/correction-approval-dialog', () => ({ CorrectionApprovalDialog: dialog }));

const { BatchRowActions } = await import('@/features/product-expiry/components/batch-row-actions');
const { BatchReportChip } = await import('@/features/product-expiry/components/batch-report-chip');
const { BatchReportHint } = await import('@/features/product-expiry/components/batch-report-hint');
const { ExpiryPermissionsProvider } = await import('@/features/product-expiry/components/expiry-permissions-provider');

afterEach(cleanup);

const baseBatch = {
  id: 'b1',
  quantity: 12,
  holdStatus: null,
  expiryStatus: 'EXPIRED',
  adjustments: [],
  variant: { cost: 10, price: 20 },
  product: { variants: [{ cost: 10, price: 20 }] },
};

const pendingReport = { id: 'a1', status: 'PENDING', type: 'PERDIDA_TOTAL' };
const pendingCorrection = { id: 'a1', status: 'PENDING', type: 'CORRECCION_CANTIDAD' };
const approvedReport = { id: 'a1', status: 'APPROVED', type: 'PERDIDA_TOTAL' };

function renderRow(
  batchOverrides: Record<string, unknown>,
  permissions: { canReport: boolean; canApprove: boolean },
  children: 'actions' | 'chip' | 'hint' = 'actions',
) {
  const batch = { ...baseBatch, ...batchOverrides } as never;
  return render(
    <ExpiryPermissionsProvider {...permissions}>
      {children === 'actions' && <BatchRowActions batch={batch} storeId="s1" subdomain="shop" isOwnerOrAdmin={permissions.canApprove} />}
      {children === 'chip' && <BatchReportChip batch={batch} />}
      {children === 'hint' && <BatchReportHint batch={batch} />}
    </ExpiryPermissionsProvider>,
  );
}

const reportButton = () => screen.queryByRole('button', { name: 'Reportar' });
const reviewButton = () => screen.queryByRole('button', { name: 'Revisar y aprobar' });
const menuButton = () => screen.queryByRole('button', { name: 'Acciones' });

describe('BatchRowActions', () => {
  it('shows "Reportar" as a button for an expired batch with no report, to who can report', () => {
    renderRow({}, { canReport: true, canApprove: false });

    expect(reportButton()).not.toBeNull();
    expect(reviewButton()).toBeNull();
  });

  it('also does it for a batch about to expire', () => {
    renderRow({ expiryStatus: 'NEAR_EXPIRY' }, { canReport: true, canApprove: false });

    expect(reportButton()).not.toBeNull();
  });

  it('also shows "Reportar" as a button for a batch that is fine (a report covers more than the date), with no empty menu', () => {
    renderRow({ expiryStatus: 'OK' }, { canReport: true, canApprove: false });

    expect(reportButton()).not.toBeNull();
    expect(menuButton()).toBeNull();
  });

  it('offers nothing, not even an empty menu, to who cannot report or approve', () => {
    const { container } = renderRow({}, { canReport: false, canApprove: false });

    expect(reportButton()).toBeNull();
    expect(menuButton()).toBeNull();
    expect(container.textContent).toBe('');
  });

  it('shows "Revisar y aprobar" as a button for a pending report, to who can approve', () => {
    renderRow({ adjustments: [pendingReport] }, { canReport: false, canApprove: true });

    expect(reviewButton()).not.toBeNull();
    expect(reportButton()).toBeNull();
  });

  it('does not offer to approve a pending report to who cannot approve it, and does not offer a second report', () => {
    renderRow({ adjustments: [pendingReport] }, { canReport: true, canApprove: false });

    expect(reviewButton()).toBeNull();
    expect(reportButton()).toBeNull();
    // The reporter still has the menu: edit the report, see the history
    expect(menuButton()).not.toBeNull();
  });

  it('has only the history in the menu of a closed batch with a report that was not approved', () => {
    renderRow({ quantity: 0, adjustments: [pendingReport] }, { canReport: true, canApprove: true });

    expect(reportButton()).toBeNull();
    expect(reviewButton()).toBeNull();
    expect(menuButton()).not.toBeNull();
  });

  it('draws nothing for a closed batch with no report', () => {
    const { container } = renderRow({ quantity: 0 }, { canReport: true, canApprove: true });

    expect(container.textContent).toBe('');
  });

  it('keeps the menu of a closed batch with an approved report', () => {
    renderRow({ quantity: 0, adjustments: [approvedReport] }, { canReport: false, canApprove: false });

    expect(menuButton()).not.toBeNull();
  });

  it('offers nothing outside of the provider (nobody can report or approve by default)', () => {
    const { container } = render(
      <BatchRowActions batch={{ ...baseBatch } as never} storeId="s1" subdomain="shop" isOwnerOrAdmin={false} />,
    );

    expect(container.textContent).toBe('');
  });
});

describe('BatchReportChip', () => {
  it('says "En revisión" while a report that stops the sales of the lot waits for approval', () => {
    renderRow({ adjustments: [pendingReport] }, { canReport: true, canApprove: true }, 'chip');

    expect(screen.getByText('En revisión')).toBeDefined();
    expect(screen.queryByText('Reporte pendiente')).toBeNull();
  });

  it('says "Reporte pendiente" for a pending report that does not stop the sales (a quantity correction)', () => {
    renderRow({ adjustments: [pendingCorrection] }, { canReport: true, canApprove: true }, 'chip');

    expect(screen.getByText('Reporte pendiente')).toBeDefined();
    expect(screen.queryByText('En revisión')).toBeNull();
  });

  it('says nothing without a pending report', () => {
    renderRow({ adjustments: [approvedReport] }, { canReport: true, canApprove: true }, 'chip');

    expect(screen.queryByText('Reporte pendiente')).toBeNull();
    expect(screen.queryByText('En revisión')).toBeNull();
  });
});

describe('BatchReportHint', () => {
  it('tells who can report to report an expired batch', () => {
    renderRow({}, { canReport: true, canApprove: false }, 'hint');

    expect(screen.getByRole('note').textContent).toContain('Este lote venció');
  });

  it('tells who can report that a batch about to expire can be reported', () => {
    renderRow({ expiryStatus: 'NEAR_EXPIRY' }, { canReport: true, canApprove: false }, 'hint');

    expect(screen.getByRole('note').textContent).toContain('vence pronto');
  });

  it('tells who can approve that a report waits for them', () => {
    renderRow({ adjustments: [pendingReport] }, { canReport: false, canApprove: true }, 'hint');

    expect(screen.getByRole('note').textContent).toContain('esperando tu aprobación');
    expect(screen.getByRole('note').textContent).toContain('el lote no se vende');
  });

  it('does not say the lot is not sold for a pending quantity correction', () => {
    renderRow({ adjustments: [pendingCorrection] }, { canReport: false, canApprove: true }, 'hint');

    expect(screen.getByRole('note').textContent).toContain('esperando tu aprobación');
    expect(screen.getByRole('note').textContent).not.toContain('no se vende');
  });

  it('tells who cannot approve that the owner has to', () => {
    renderRow({ adjustments: [pendingReport] }, { canReport: true, canApprove: false }, 'hint');

    expect(screen.getByRole('note').textContent).toContain('el dueño o quien apruebe');
    expect(screen.getByRole('note').textContent).toContain('el lote no se vende');
  });

  it('does not tell to report to who cannot report', () => {
    renderRow({}, { canReport: false, canApprove: true }, 'hint');

    expect(screen.queryByRole('note')).toBeNull();
  });
});

// Radix menus ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

describe('BatchRowActions menu (list unification)', () => {
  const approvedClaim = { id: 'a2', status: 'APPROVED', type: 'RECLAMO_PROVEEDOR' };

  async function openMenu() {
    const trigger = menuButton() as HTMLElement;
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    return screen.findAllByRole('menuitem');
  }

  it('draws the menu trigger with the shared row look (outline, icon-xs)', () => {
    renderRow({ adjustments: [pendingReport] }, { canReport: true, canApprove: false });

    // outline → dark:bg-input/30; icon-xs → size-6 (ghost has neither)
    expect(menuButton()?.className).toContain('dark:bg-input/30');
    expect(menuButton()?.className).toContain('size-6');
  });

  it('keeps "Editar reporte" and the lot history for a pending report', async () => {
    renderRow({ adjustments: [pendingReport] }, { canReport: true, canApprove: false });

    const items = (await openMenu()).map((item) => item.textContent);
    expect(items).toEqual(['Editar reporte', 'Ver historial de este lote']);
  });

  it('keeps "Ver reporte aprobado" and the lot history for an approved report', async () => {
    renderRow({ adjustments: [approvedReport] }, { canReport: true, canApprove: true });

    const items = (await openMenu()).map((item) => item.textContent);
    expect(items).toEqual(['Ver reporte aprobado', 'Ver historial de este lote']);
  });

  it('keeps the claim, "Crédito recibido" and the lot history for a lot on hold', async () => {
    renderRow({ holdStatus: 'PENDING_CREDIT', adjustments: [approvedClaim] }, { canReport: true, canApprove: true });

    const items = (await openMenu()).map((item) => item.textContent);
    expect(items).toEqual(['Ver reclamo al proveedor', 'Crédito recibido', 'Ver historial de este lote']);
  });

  it('keeps "Reportar" and "Revisar y aprobar" as labelled buttons, not icon actions', () => {
    renderRow({}, { canReport: true, canApprove: false });
    // size sm → h-7, a button with its text (an icon row action is size-6)
    expect(reportButton()?.className).toContain('h-7');

    cleanup();
    renderRow({ adjustments: [pendingReport] }, { canReport: false, canApprove: true });
    expect(reviewButton()?.className).toContain('h-7');
  });
});
