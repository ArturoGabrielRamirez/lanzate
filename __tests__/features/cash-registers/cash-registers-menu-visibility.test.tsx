import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import { render } from '@/__tests__/helpers/render-with-intl';
import type { SidebarAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import type { SubNavLabels } from '@/features/stores/types/sidebar.types';

mock.module('react-hotkeys-hook', () => ({
  useHotkeys: () => {},
}));

mock.module('@/features/global/components/item/item', () => ({
  Item: ({ label }: { label: React.ReactNode }) => <span>{label}</span>,
}));

mock.module('@/features/landing/components/industrial/blueprint-frame', () => ({
  BlueprintFrame: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

mock.module('@/features/global/components/tooltip/tooltip', () => ({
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
  const [{ StoreSideNav }, { SectionSidebarLayout }] = await Promise.all([
    import('@/features/stores/components/store-side-nav'),
    import('@/features/global/components/section-sidebar-layout/section-sidebar-layout'),
  ]);

  return render(
    <SectionSidebarLayout initialCollapsed={false}>
      <StoreSideNav subdomain="tienda" storeId={storeId} accessContext={accessContext} />
    </SectionSidebarLayout>,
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

  it('shows "Historial de turnos" to a supervisor, linking to its own page', async () => {
    const { getAllByRole } = await renderDesktopNav(
      previewStoreId,
      employeeAccess({ can_manage_branches: false, can_supervise_cash_registers: true }),
    );

    expect(
      getAllByRole('link', { name: 'Historial de turnos' }).some(
        (link) => link.getAttribute('href') === '/es/stores/tienda/operations/cash-shifts',
      ),
    ).toBe(true);
  });

  it('hides "Historial de turnos" from a branch manager who does not supervise (the history is for supervisors)', async () => {
    const { queryAllByRole } = await renderDesktopNav(
      previewStoreId,
      employeeAccess({ can_manage_branches: true, can_supervise_cash_registers: false }),
    );

    expect(queryAllByRole('link', { name: 'Historial de turnos' })).toHaveLength(0);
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

  it('shows the mobile toolbar entry only when its permission-and-flag gate is enabled', async () => {
    const { buildStoreFloatingNavConfig } = await import('@/features/stores/constants/floating-nav-store.config');
    const subNav = new Proxy({}, { get: (_t, key) => String(key) }) as SubNavLabels;
    const labels = {
      myStore: 'myStore', products: 'products', orders: 'orders', history: 'history',
      analytics: 'analytics', settings: 'settings', newSale: 'newSale', subNav,
    };
    const myStoreHrefs = (storeId: string, accessContext: SidebarAccessContext) => {
      const { options } = buildStoreFloatingNavConfig({
        storeBase: '/stores/tienda', segment: 'operations', subsegment: '', subsubsegment: '',
        labels, storeId, accessContext,
      });
      const myStore = options.find((o) => o.id === 'store-operations');
      return myStore?.kind === 'menu' ? myStore.entries.map((e) => (e.kind === 'link' ? e.href : undefined)) : [];
    };

    expect(
      myStoreHrefs(previewStoreId, employeeAccess({ can_manage_branches: false, can_supervise_cash_registers: true })),
    ).toContain('/stores/tienda/operations/cash-registers');
    expect(
      myStoreHrefs(previewStoreId, employeeAccess({ can_manage_branches: false, can_supervise_cash_registers: false })),
    ).not.toContain('/stores/tienda/operations/cash-registers');
    expect(myStoreHrefs('store-outside-preview', { isOwner: true, permissions: null })).not.toContain(
      '/stores/tienda/operations/cash-registers',
    );
  });
});
