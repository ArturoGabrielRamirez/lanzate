'use client';

import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import type { BalanceFiltersBarProps } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { Input } from '@/features/shadcn/components/ui/input';

/** The "all" option of each select filter, and an empty URL value. */
const ALL = '';

/**
 * Balance Filters Bar (stage 17, spec §4.14)
 *
 * The balance's filters, kept in the URL (nuqs, `shallow: false`, like the
 * Analíticas filters) so the page reads them on the server and a link keeps
 * them: first and last Argentine day, branch, register and cashier. The days
 * show what the page resolved (the last week when the URL has none). The
 * registers narrow to the chosen branch, archived ones marked.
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

  const hasFilters = Object.values(params).some((value) => value !== ALL);

  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
      <div className="flex flex-col gap-1.5">
        <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
          {t('from')}
        </Typography>
        <Input
          type="date"
          value={filters.from}
          max={filters.to}
          onChange={(event) => update({ from: event.target.value })}
          disabled={isPending}
          aria-label={t('from')}
          className="h-9 rounded-[4px] bg-card px-3 text-[11px]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
          {t('to')}
        </Typography>
        <Input
          type="date"
          value={filters.to}
          min={filters.from}
          onChange={(event) => update({ to: event.target.value })}
          disabled={isPending}
          aria-label={t('to')}
          className="h-9 rounded-[4px] bg-card px-3 text-[11px]"
        />
      </div>
      <OptionSelect
        value={filters.branchId ?? ALL}
        // A register of another branch would leave everything empty: drop it
        onChange={(value) => update({ branchId: value, registerId: ALL })}
        options={branchOptions}
      />
      <OptionSelect value={filters.registerId ?? ALL} onChange={(value) => update({ registerId: value })} options={registerOptions} />
      <OptionSelect value={filters.cashierUserId ?? ALL} onChange={(value) => update({ cashierUserId: value })} options={cashierOptions} />
      {hasFilters && (
        <Button
          variant="ghost"
          size="lg"
          disabled={isPending}
          onClick={() => update({ from: ALL, to: ALL, branchId: ALL, registerId: ALL, cashierUserId: ALL })}
        >
          {t('clear')}
        </Button>
      )}
      {isPending && <Spinner size="sm" className="self-center text-muted-foreground" label={t('loading')} />}
    </div>
  );
}
