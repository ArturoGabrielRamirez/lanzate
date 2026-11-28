/**
 * Cash Shift Summary Message Keys
 *
 * Translation keys (root translator) of the summary card and the closing tiles of the cash shift
 * detail. Most are texts the page already had.
 */
export const CASH_SHIFT_SUMMARY_MESSAGES = {
  TAG: 'store.cashRegisters.shiftDetail.summary.tag',
  WITH_DIFFERENCE: 'store.cashRegisters.shiftDetail.summary.withDifference',
  UNKNOWN_PERSON: 'store.cashRegisters.receipt.unknownPerson',
  NOT_COUNTED: 'store.cashRegisters.receipt.notCounted',
  CASHIER: 'store.cashRegisters.receipt.cashier',
  OPENED_AT: 'store.cashRegisters.receipt.openedAt',
  CLOSED_AT: 'store.cashRegisters.receipt.closedAt',
  CLOSED_BY: 'store.cashRegisters.receipt.closedBy',
  EXPECTED_CASH: 'store.cashRegisters.receipt.expectedCash',
  COUNTED_CASH: 'store.cashRegisters.receipt.countedCash',
  OPENING_COUNTED: 'store.cashRegisters.shiftDetail.openingCounted',
  CORRECTED_COUNT: 'store.cashRegisters.shiftDetail.correctedCount',
  CLOSING_DIFFERENCE: 'store.cashRegisters.shiftDetail.closingDifference',
  ADJUSTMENTS_TOTAL: 'store.cashRegisters.shiftDetail.adjustmentsTotal',
  EXPLAINED_DIFFERENCE: 'store.cashRegisters.shiftDetail.explainedDifference',
} as const;

/** The state of a shift: this prefix plus `OPEN`, `CLOSED` or `CONFLICT`. */
export const CASH_SHIFT_STATUS_MESSAGE_PREFIX = 'store.cashRegisters.shiftDetail.status.';
