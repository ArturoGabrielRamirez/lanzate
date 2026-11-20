import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import { render } from '@/__tests__/helpers/render-with-intl';
import type { SidebarAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';

mock.module('react-hotkeys-hook', () => ({
  useHotkeys: () => {},
}));

mock.module('@/features/global/components/item/item', () => ({
  Item: ({ label }: { label: React.ReactNode }) => <span>{label}</span>,
}));

mock.module('@/features/landing/components/industrial/blueprint-frame', () => ({
  BlueprintFrame: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

mock.module('@/features/shadcn/components/ui/tooltip', () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipContent: () => null,
}));

mock.module('@/features/global/hooks/use-bottom-nav', () => ({
  useBottomNav: () => ({ setActivePanel: mock() }),
}));

const previewStoreId = PREVIEW_STORE_ID_FOR_TESTS;

afterEach(cleanup);

function employeeAccess(
  permissions: Pick<StoreEmployeePermissions, 'can_manage_branches' | 'can_supervise_cash_registers'>,
): SidebarAccessContext {
  return {
    isOwner: false,
    permissions: permissions as StoreEmployeePermissions,
  };
}

async function renderDesktopNav(storeId: string, accessContext: SidebarAccessContext) {
  const [{ StoreSideNav }, { StoreSidebarLayout }] = await Promise.all([
    import('@/features/stores/components/store-side-nav'),
    import('@/features/stores/components/store-sidebar-layout'),
  ]);

  return render(
    <StoreSidebarLayout initialCollapsed={false}>
      <StoreSideNav subdomain="tienda" storeId={storeId} accessContext={accessContext} />
    </StoreSidebarLayout>,
    { pathname: '/stores/tienda/operations' },
  );
}

describe('cash-registers menu visibility', () => {
  it('shows the desktop entry to a supervisor in a preview store', async () => {
    const { getAllByRole } = await renderDesktopNav(
      previewStoreId,
      employeeAccess({ can_manage_branches: false, can_supervise_cash_registers: true }),
    );

    expect(
      getAllByRole('link', { name: 'Cajas' }).some(
        (link) => link.getAttribute('href') === '/es/stores/tienda/operations/cash-registers',
      ),
    ).toBe(true);
  });

  it('shows the desktop entry to a branch manager even without the supervisor permission', async () => {
    const { getAllByRole } = await renderDesktopNav(
      previewStoreId,
      employeeAccess({ can_manage_branches: true, can_supervise_cash_registers: false }),
    );

    expect(getAllByRole('link', { name: 'Cajas' }).length).toBeGreaterThan(0);
  });

  it('shows the desktop entry to the owner of a preview store', async () => {
    const { getAllByRole } = await renderDesktopNav(previewStoreId, {
      isOwner: true,
      permissions: null,
    });

    expect(getAllByRole('link', { name: 'Cajas' }).length).toBeGreaterThan(0);
  });

  it('hides the entry without either permission, and outside the release flag even for the owner', async () => {
    const denied = await renderDesktopNav(
      previewStoreId,
      employeeAccess({ can_manage_branches: false, can_supervise_cash_registers: false }),
    );
    expect(denied.queryAllByRole('link', { name: 'Cajas' })).toHaveLength(0);

    const ownerOutsidePreview = await renderDesktopNav('store-outside-preview', {
      isOwner: true,
      permissions: null,
    });
    expect(ownerOutsidePreview.queryAllByRole('link', { name: 'Cajas' })).toHaveLength(0);
  });

  it('shows the mobile entry only when its permission-and-flag gate is enabled', async () => {
    const { OperationsActionsPanel } = await import(
      '@/features/stores/components/bottom-nav/operations-actions-panel'
    );
    const labels = {
      home: 'Inicio',
      branches: 'Sucursales',
      cashRegisters: 'Cajas',
      suppliers: 'Proveedores',
      supplierOrders: 'Pedidos a proveedores',
    };

    const visible = render(
      <OperationsActionsPanel storeBase="/stores/tienda" labels={labels} showCashRegisters />,
      { pathname: '/stores/tienda/operations' },
    );
    expect(visible.getByRole('link', { name: 'Cajas' }).getAttribute('href')).toBe(
      '/es/stores/tienda/operations/cash-registers',
    );
    visible.unmount();

    const hidden = render(
      <OperationsActionsPanel storeBase="/stores/tienda" labels={labels} showCashRegisters={false} />,
      { pathname: '/stores/tienda/operations' },
    );
    expect(hidden.queryByRole('link', { name: 'Cajas' })).toBeNull();
  });
});
