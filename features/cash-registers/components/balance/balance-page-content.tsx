'use client';

import { Plus, Scale } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { BalanceCsvExportButton } from '@/features/cash-registers/components/balance/balance-csv-export-button';
import { BalanceFiltersBar } from '@/features/cash-registers/components/balance/balance-filters-bar';
import { BalanceFlowView } from '@/features/cash-registers/components/balance/balance-flow-view';
import { BalanceResultView } from '@/features/cash-registers/components/balance/balance-result-view';
import { StoreExpenseDialog } from '@/features/cash-registers/components/balance/store-expense-dialog';
import { StoreExpenseList } from '@/features/cash-registers/components/balance/store-expense-list';
import { VoidStoreExpenseDialog } from '@/features/cash-registers/components/balance/void-store-expense-dialog';
import type {
  BalancePageContentProps,
  BalanceStoreExpenseItem,
  BalanceView,
} from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { SelectableChip } from '@/features/global/components/selectable-chip/selectable-chip';
import { useRouter } from '@/i18n/navigation';

/**
 * Balance Page Content (stage 17, spec §4.14, §6.3)
 *
 * The balance screen: title with the way back to Analíticas, the filters, the
 * chips ("Flujo de caja" / "Resultado"; in the result, "con costos y gastos"
 * or "sin") and "Exportar CSV". The server already built both result
 * variants, so the chips switch without asking again. With nothing in the
 * period, an `EmptyState`. A period cut to `BALANCE_MAX_RANGE_DAYS` says so
 * under the period.
 *
 * Stage 18: "Nuevo gasto" (an off-drawer expense, `StoreExpenseDialog`) and,
 * under the view, the expenses one by one with their photo and "Anular"
 * (`StoreExpenseList`), hidden with a register or cashier filter like their
 * totals. Both reload the page after writing.
 */
export function BalancePageContent({ report, subdomain, storeId, branches, registers, cashiers }: BalancePageContentProps) {
  const t = useTranslations('store.analytics.balance');
  const router = useRouter();
  const [view, setView] = useState<BalanceView>('flow');
  const [withCosts, setWithCosts] = useState(true);
  const [creatingExpense, setCreatingExpense] = useState(false);
  const [voidingExpense, setVoidingExpense] = useState<BalanceStoreExpenseItem | null>(null);

  const refresh = () => router.refresh();

  const result = withCosts ? report.resultWithCosts : report.resultWithoutCosts;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between">
        <BalanceFiltersBar filters={report.filters} branches={branches} registers={registers} cashiers={cashiers} />
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="field"
            startIcon={<Plus className="size-3.5" aria-hidden="true" />}
            onClick={() => setCreatingExpense(true)}
            hideTextOnMobile
            aria-label={t('storeExpenses.newButton')}
          >
            {t('storeExpenses.newButton')}
          </Button>
          <BalanceCsvExportButton
            report={report}
            result={result}
            subdomain={subdomain}
            branches={branches}
            registers={registers}
            cashiers={cashiers}
          />
        </div>
      </div>



      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('views.aria')}>
        <SelectableChip selected={view === 'flow'} onClick={() => setView('flow')}>
          {t('views.flow')}
        </SelectableChip>
        <SelectableChip selected={view === 'result'} onClick={() => setView('result')}>
          {t('views.result')}
        </SelectableChip>
        {view === 'result' && (
          <>
            <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
            <SelectableChip selected={withCosts} onClick={() => setWithCosts(true)}>
              {t('costs.with')}
            </SelectableChip>
            <SelectableChip selected={!withCosts} onClick={() => setWithCosts(false)}>
              {t('costs.without')}
            </SelectableChip>
          </>
        )}
      </div>

      {report.isEmpty ? (
        <EmptyState icon={<Scale className="h-4 w-4" />} title={t('empty')} />
      ) : view === 'flow' ? (
        <BalanceFlowView flow={report.flow} hasCashScope={report.hasCashScope} />
      ) : (
        <BalanceResultView result={result} hasCashScope={report.hasCashScope} />
      )}

      {!report.hasCashScope && report.storeExpenseItems.length > 0 && (
        <StoreExpenseList items={report.storeExpenseItems} onVoid={setVoidingExpense} />
      )}

      {creatingExpense && (
        <StoreExpenseDialog storeId={storeId} branches={branches} onOpenChange={setCreatingExpense} onDone={refresh} />
      )}
      {voidingExpense && (
        <VoidStoreExpenseDialog
          key={voidingExpense.id}
          expense={voidingExpense}
          onOpenChange={(open) => !open && setVoidingExpense(null)}
          onDone={refresh}
        />
      )}
    </div>
  );
}
