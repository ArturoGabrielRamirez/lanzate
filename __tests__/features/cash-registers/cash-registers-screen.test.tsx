import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type {
  CashRegisterScreenRow,
  StoreCashSettingsRow,
} from '@/features/cash-registers/types/cash-registers.types';

mock.module('@/features/cash-registers/actions/archive-cash-register.action', () => ({
  archiveCashRegisterAction: mock(async () => ({ hasError: false })),
}));

mock.module('@/features/cash-registers/components/admin/cash-register-form-dialog', () => ({
  CashRegisterFormDialog: () => null,
}));

mock.module('@/features/cash-registers/components/admin/cash-settings-panel', () => ({
  CashSettingsPanel: () => <div data-testid="cash-settings-panel" />,
}));

mock.module('@/features/cash-registers/components/admin/register-cash-between-shifts-dialog', () => ({
  RegisterCashBetweenShiftsDialog: () => null,
}));

const settings: StoreCashSettingsRow = {
  mode: 'OPTIONAL',
  closeTolerance: 0,
  blindClose: false,
  largeExpenseThreshold: null,
};

afterEach(cleanup);

function register(overrides: Partial<CashRegisterScreenRow> = {}): CashRegisterScreenRow {
  return {
    id: 'register-1',
    name: 'Caja principal',
    branchId: 'branch-1',
    branchName: 'Centro',
    status: 'FREE',
    lastClosedCash: 1200,
    openShift: null,
    cashierName: null,
    ...overrides,
  };
}

describe('cash-registers screen permissions and row states', () => {
  it('lets a supervisor withdraw and contribute, but hides configuration controls', async () => {
    const { CashRegistersPageContent } = await import(
      '@/features/cash-registers/components/admin/cash-registers-page-content'
    );
    const view = render(
      <CashRegistersPageContent
        storeId="store-1"
        settings={settings}
        branches={[{ id: 'branch-1', name: 'Centro', isMain: true }]}
        registers={[register()]}
        canConfigure={false}
        canSupervise
      />,
    );

    expect(view.getByRole('button', { name: 'Retirar efectivo de Caja principal' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Aportar efectivo a Caja principal' })).toBeTruthy();
    expect(view.getAllByText('Libre').length).toBeGreaterThan(0);
    expect(view.getByText('Modo de cajas')).toBeTruthy();
    expect(view.queryByTestId('cash-settings-panel')).toBeNull();
    expect(view.queryByRole('button', { name: 'Nueva caja' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Renombrar Caja principal' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Archivar Caja principal' })).toBeNull();
  });

  it('lets a configurator manage the register but does not show supervisor cash actions', async () => {
    const { CashRegistersPageContent } = await import(
      '@/features/cash-registers/components/admin/cash-registers-page-content'
    );
    const view = render(
      <CashRegistersPageContent
        storeId="store-1"
        settings={settings}
        branches={[{ id: 'branch-1', name: 'Centro', isMain: true }]}
        registers={[register()]}
        canConfigure
        canSupervise={false}
      />,
    );

    expect(view.getByTestId('cash-settings-panel')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Nueva caja' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Renombrar Caja principal' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Archivar Caja principal' })).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Retirar efectivo de Caja principal' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Aportar efectivo a Caja principal' })).toBeNull();
  });

  it('hides contribute in “Sin cajas” mode while preserving an available withdrawal', async () => {
    const { CashRegisterRow } = await import('@/features/cash-registers/components/admin/cash-register-row');
    const view = render(
      <CashRegisterRow
        register={register()}
        mode="DISABLED"
        canConfigure={false}
        canSupervise
        onRename={() => {}}
        onArchive={() => {}}
        onMoveCash={() => {}}
      />,
    );

    expect(view.getByRole('button', { name: 'Retirar efectivo de Caja principal' })).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Aportar efectivo a Caja principal' })).toBeNull();
  });

  it('shows plan-blocked status and allows a supervisor to withdraw, but not contribute', async () => {
    const { CashRegisterRow } = await import('@/features/cash-registers/components/admin/cash-register-row');
    const view = render(
      <CashRegisterRow
        register={register({ status: 'PLAN_BLOCKED' })}
        mode="OPTIONAL"
        canConfigure={false}
        canSupervise
        onRename={() => {}}
        onArchive={() => {}}
        onMoveCash={() => {}}
      />,
    );

    expect(view.getAllByText('Bloqueada por el plan').length).toBeGreaterThan(0);
    expect(view.getByRole('button', { name: 'Retirar efectivo de Caja principal' })).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Aportar efectivo a Caja principal' })).toBeNull();
  });

  it('does not offer between-shift cash actions while a register is in use', async () => {
    const { CashRegisterRow } = await import('@/features/cash-registers/components/admin/cash-register-row');
    const view = render(
      <CashRegisterRow
        register={register({
          status: 'IN_USE',
          lastClosedCash: null,
          openShift: { openedByUserId: 'user-1', openedAt: new Date('2026-11-12T10:00:00Z') },
          cashierName: 'Ana',
        })}
        mode="OPTIONAL"
        canConfigure={false}
        canSupervise
        onRename={() => {}}
        onArchive={() => {}}
        onMoveCash={() => {}}
      />,
    );

    expect(view.queryByRole('button', { name: 'Retirar efectivo de Caja principal' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Aportar efectivo a Caja principal' })).toBeNull();
    expect(view.getAllByText('En uso').length).toBeGreaterThan(0);
  });
});
