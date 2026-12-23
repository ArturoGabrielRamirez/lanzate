'use client';

import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import type { BalanceFiltersBarProps } from '@/features/cash-registers/types/cash-registers.types';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { InputField } from '@/features/global/components/form';
import { OptionSelect } from '@/features/global/components/option-select/option-select';

/** The "all" option of each select filter, and an empty URL value. */
const ALL = '';

/**
 * Balance Filters Bar (stage 17, spec §4.14)
 *
 * The balance's filters, kept in the URL (nuqs, `shallow: false`, like the
 * Analíticas filters) so the page reads them on the server and a link keeps
 * them: first and last Argentine day, branch, register and cashier. The days
 * show what the page resolved (the last week when the URL has none). The
 * registers narrow to the chosen branch, archived ones marked. All of them live
 * in the Filters dialog; ActiveFiltersBadge counts the ones set in the URL and
 * shows the loading state.
 */
export function BalanceFiltersBar({ filters, branches, registers, cashiers }: BalanceFiltersBarProps) {
  const t = useTranslations('store.analytics.balance.filters');
  const [isPending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(
    {
      from: parseAsString.withDefault(ALL),
      to: parseAsString.withDefault(ALL),
      branchId: parseAsString.withDefault(ALL),
      registerId: parseAsString.withDefault(ALL),
      cashierUserId: parseAsString.withDefault(ALL),
    },
    { shallow: false },
  );

  function update(patch: Partial<typeof params>) {
    startTransition(() => {
      // An empty value drops the key from the URL
      void setParams(Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, value === ALL ? null : value])));
    });
  }

  const branchOptions = [{ value: ALL, label: t('allBranches') }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))];
  const registerOptions = [
    { value: ALL, label: t('allRegisters') },
    ...registers
      .filter((register) => !filters.branchId || register.branchId === filters.branchId)
      .map((register) => ({
        value: register.id,
        label: register.archived ? t('archivedRegister', { name: register.name }) : register.name,
      })),
  ];
  const cashierOptions = [
    { value: ALL, label: t('allCashiers') },
    ...cashiers.map((cashier) => ({ value: cashier.userId, label: cashier.name ?? t('unknownCashier') })),
  ];

  const activeFiltersCount = Object.values(params).filter((value) => value !== ALL).length;
  const clearFilters = () => update({ from: ALL, to: ALL, branchId: ALL, registerId: ALL, cashierUserId: ALL });

  return (
    <div className="flex items-center gap-2">
      <FiltersDialog count={activeFiltersCount} onClear={clearFilters} isPending={isPending}>
        <FiltersDialogField label={t('from')}>
          <InputField
            label={t('from')}
            placeholder=""
            hideLabel
            type="date"
            value={filters.from}
            max={filters.to}
            onChange={(event) => update({ from: event.currentTarget.value })}
            disabled={isPending}
          />
        </FiltersDialogField>
        <FiltersDialogField label={t('to')}>
          <InputField
            label={t('to')}
            placeholder=""
            hideLabel
            type="date"
            value={filters.to}
            min={filters.from}
            onChange={(event) => update({ to: event.currentTarget.value })}
            disabled={isPending}
          />
        </FiltersDialogField>
        <FiltersDialogField label={t('branchLabel')}>
          <OptionSelect
            value={filters.branchId ?? ALL}
            // A register of another branch would leave everything empty: drop it
            onChange={(value) => update({ branchId: value, registerId: ALL })}
            options={branchOptions}
          />
        </FiltersDialogField>
        <FiltersDialogField label={t('registerLabel')}>
          <OptionSelect value={filters.registerId ?? ALL} onChange={(value) => update({ registerId: value })} options={registerOptions} />
        </FiltersDialogField>
        <FiltersDialogField label={t('cashierLabel')}>
          <OptionSelect value={filters.cashierUserId ?? ALL} onChange={(value) => update({ cashierUserId: value })} options={cashierOptions} />
        </FiltersDialogField>
      </FiltersDialog>
      <ActiveFiltersBadge count={activeFiltersCount} onClear={clearFilters} isPending={isPending} />
    </div>
  );
}
