import type { BalanceCsvLabels, BalanceReport, BalanceResult } from '@/features/cash-registers/types/cash-registers.types';
import { buildCsvText } from '@/features/product-import/utils/csv-text';

/** An amount as Excel in Spanish reads it: two decimals with a comma, no thousands separator. */
function csvAmount(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

/**
 * Build Balance CSV
 *
 * The balance as CSV text (spec §4.14 "Exportar CSV"), one section after the
 * other with a blank line between them: the period and one line per active
 * filter (branch, register, cashier, by name), collected per group and
 * method, collected per day, refunds per medium, movements per category,
 * differences per closing day, off-drawer expenses, the result shown on screen
 * (`result`: with or without costs) with the notes the screen shows under it
 * (estimated costs, a register or cashier filter the result ignores, which
 * orders the sales are, Mercado Pago fees not discounted) and its
 * "Información (no resta)" block. The file goes to the accountant, away from
 * the screen, so it carries the same caveats.
 *
 * Same CSV format as the product import (`buildCsvText`: `;` separated, `sep=;`
 * first line, CRLF), so Excel in Spanish splits the columns and reads the
 * decimal commas; `downloadCsvFile` encodes it as Windows-1252.
 *
 * Pure: every text comes already translated in `labels`.
 */
export function buildBalanceCsv(report: BalanceReport, result: BalanceResult, labels: BalanceCsvLabels): string {
  const { flow } = report;
  const { columns, sections } = labels;
  const rows: string[][] = [[labels.title], [labels.period]];
  for (const filter of labels.filters) rows.push([filter.label, filter.name]);
  rows.push([]);

  rows.push([sections.collected], [columns.group, columns.method, columns.count, columns.amount]);
  for (const line of flow.collected) {
    rows.push([labels.groupName(line.group), labels.methodName(line), String(line.count), csvAmount(line.amount)]);
  }
  rows.push([labels.total, '', '', csvAmount(flow.collectedTotal)], []);

  rows.push(
    [sections.collectedByDay],
    [columns.day, labels.groupName('REGISTER'), labels.groupName('NO_REGISTER'), labels.groupName('ONLINE'), columns.total],
  );
  for (const day of flow.collectedByDay) {
    rows.push([day.day, csvAmount(day.register), csvAmount(day.noRegister), csvAmount(day.online), csvAmount(day.total)]);
  }
  rows.push([]);

  rows.push([sections.refunds], [columns.medium, columns.count, columns.amount]);
  for (const line of flow.refunds) rows.push([labels.mediumName(line.medium), String(line.count), csvAmount(line.amount)]);
  rows.push([labels.total, '', csvAmount(flow.refundsTotal)], []);

  rows.push([sections.movements], [columns.type, columns.category, columns.count, columns.amount]);
  for (const line of flow.movements) {
    rows.push([labels.movementTypeName(line.type), labels.movementName(line), String(line.count), csvAmount(line.amount)]);
  }
  rows.push([]);

  rows.push(
    [sections.differences],
    [
      columns.day,
      columns.branch,
      columns.register,
      columns.cashier,
      columns.shifts,
      columns.closingDifference,
      columns.adjustments,
      columns.explainedDifference,
      columns.corrections,
    ],
  );
  for (const line of flow.differences) {
    // Every shift closed without a count: no difference to report, an empty cell like the screen's "—" (not a perfect 0,00).
    const allUncounted = line.uncountedShifts === line.shiftsCount;
    rows.push([
      line.day,
      line.branchName,
      line.registerName,
      labels.cashierName(line.cashierName),
      String(line.shiftsCount),
      allUncounted ? '' : csvAmount(line.closingDifference),
      csvAmount(line.adjustmentsTotal),
      allUncounted ? '' : csvAmount(line.explainedDifference),
      String(line.correctionsCount),
    ]);
  }
  rows.push([]);

  rows.push([sections.storeExpenses], [columns.category, columns.count, columns.amount]);
  for (const line of flow.storeExpenses) rows.push([labels.categoryName(line.category), String(line.count), csvAmount(line.amount)]);
  rows.push([labels.total, '', csvAmount(flow.storeExpensesTotal)], []);

  rows.push([sections.result], [columns.concept, columns.amount]);
  for (const line of result.lines) rows.push([labels.resultLineName(line), csvAmount(line.amount)]);
  rows.push([labels.total, csvAmount(result.total)]);
  if (result.hasEstimatedCosts) rows.push([labels.notes.estimatedCosts]);
  if (report.hasCashScope) rows.push([labels.notes.scopeIgnored]);
  rows.push([labels.notes.basis], [labels.notes.mpFees], []);

  rows.push([sections.info], [columns.concept, columns.amount, columns.note]);
  for (const line of result.info) rows.push([labels.infoLineName(line), csvAmount(line.amount), labels.infoNote(line)]);

  return buildCsvText(rows);
}
