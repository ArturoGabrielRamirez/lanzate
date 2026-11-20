/**
 * Cash Registers Messages Constants
 *
 * Translation keys for cash-registers server actions (spec §4.0, §4.3, §4.4).
 * Values are next-intl keys so the client calls `t(result.message)`.
 */

export const CASH_REGISTERS_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'errors.cashRegisters.notAuthenticated',
  /** `mode = DISABLED` — also the effective mode with the release flag off (§4.18). */
  DISABLED: 'errors.cashRegisters.disabled',
  /** The acting employee isn't active, or lost `can_operate_cash_register` (hallazgo 6). */
  FORBIDDEN: 'errors.cashRegisters.forbidden',
  /** The register isn't active, isn't of this branch/store, or is blocked by the plan. */
  REGISTER_UNAVAILABLE: 'errors.cashRegisters.registerUnavailable',
  /** Another shift is already open on this register, picked to open a new one (§4.3). */
  REGISTER_IN_USE: 'errors.cashRegisters.registerInUse',
  /** "Retirar efectivo" on a register that already has an open shift (§4.17). */
  WITHDRAWAL_REGISTER_IN_USE: 'errors.cashRegisters.withdrawalRegisterInUse',
  /** "Aportar efectivo" on a register that already has an open shift (§4.17). */
  CONTRIBUTION_REGISTER_IN_USE: 'errors.cashRegisters.contributionRegisterInUse',
  /** This person already has an open shift at this store (one per person per store, Q4). */
  SHIFT_ALREADY_OPEN: 'errors.cashRegisters.shiftAlreadyOpen',
  /** The opening count differs from the expected and no reason was given. */
  OPENING_REASON_REQUIRED: 'errors.cashRegisters.openingReasonRequired',
  /** Amount with more than two decimals, or over `CASH_AMOUNT_MAX`. */
  AMOUNT_INVALID: 'errors.cashRegisters.amountInvalid',
  REASON_TOO_LONG: 'errors.cashRegisters.reasonTooLong',
  INVALID_REFERENCE: 'errors.cashRegisters.invalidReference',
  /**
   * A wait for a row lock outlasted `lock_timeout` (spec §4.0). Since stage
   * 14b `actionWrapper` maps Postgres' 55P03 to this key for EVERY action
   * (`isLockTimeoutError`), not only the cash-registers ones — employees,
   * branches, store closing and sales too — so its text is neutral.
   */
  BUSY: 'errors.cashRegisters.busy',
  /** No shift with this id (spec §4.5, §4.7). */
  SHIFT_NOT_FOUND: 'errors.cashRegisters.shiftNotFound',
  /** The shift isn't `OPEN` anymore — closing, revealing or recording a movement on it. */
  SHIFT_NOT_OPEN: 'errors.cashRegisters.shiftNotOpen',
  /** Blind close: trying to close before counting once to see the expected (§4.5). */
  REVEAL_REQUIRED: 'errors.cashRegisters.revealRequired',
  /** `|contado − esperado| > closeTolerance` with no `differenceReason` (§4.5). */
  CLOSE_REASON_REQUIRED: 'errors.cashRegisters.closeReasonRequired',
  /** The closing withdrawal is more than what was counted (§4.5). */
  WITHDRAWAL_EXCEEDS_COUNT: 'errors.cashRegisters.withdrawalExceedsCount',
  /** A movement's `category` isn't one of `CASH_MOVEMENT_CATEGORIES_BY_TYPE[type]` (§4.7). */
  MOVEMENT_CATEGORY_INVALID: 'errors.cashRegisters.movementCategoryInvalid',
  /** `SUPPLIER_PAYMENT`/`SUPPLIER_REFUND` without a `supplierName` (§4.7). */
  SUPPLIER_NAME_REQUIRED: 'errors.cashRegisters.supplierNameRequired',
  /** No movement with this id (§4.7). */
  MOVEMENT_NOT_FOUND: 'errors.cashRegisters.movementNotFound',
  /** Voiding an already-voided movement (§4.7). */
  MOVEMENT_ALREADY_VOIDED: 'errors.cashRegisters.movementAlreadyVoided',
  /** `CLOSING_WITHDRAWAL`, or a between-shifts movement (stage 5) — never voidable (§4.7). */
  MOVEMENT_NOT_VOIDABLE: 'errors.cashRegisters.movementNotVoidable',
  /**
   * The release flag (§4.18) rejects a write for a store outside it: settings
   * with `mode ≠ DISABLED`, creating/renaming/archiving a register, opening a
   * shift (already `DISABLED`-gated above, but this key covers the paths that
   * check the flag directly instead of through the mode), "Retirar efectivo",
   * "Aportar efectivo" (§4.1, §4.2, §4.17).
   */
  NOT_AVAILABLE: 'errors.cashRegisters.notAvailable',
  /** Yup shape: `mode` isn't one of `CashRegisterMode` (§4.1). */
  MODE_INVALID: 'errors.cashRegisters.modeInvalid',
  /** Settings save moving to `DISABLED` with `OPEN` shifts at the store (§4.1, S6). */
  SETTINGS_OPEN_SHIFTS: 'errors.cashRegisters.settingsOpenShifts',
  /** Yup shape: a register's `name` isn't 1-60 characters (§4.2). */
  REGISTER_NAME_INVALID: 'errors.cashRegisters.registerNameInvalid',
  /** Another active register of the same branch already has this name (§4.2, §3.4). */
  REGISTER_NAME_TAKEN: 'errors.cashRegisters.nameTaken',
  /** `ACCOUNT_LIMITS[...].cashRegistersPerBranch` reached, creating a register (§4.2). */
  REGISTER_LIMIT_REACHED_FREE: 'errors.cashRegisters.limitReached.free',
  REGISTER_LIMIT_REACHED_PRO: 'errors.cashRegisters.limitReached.pro',
  REGISTER_LIMIT_REACHED_EXCEEDED: 'errors.cashRegisters.limitReached.exceeded',
  /** Archiving a register that has an open shift (§4.2, S7). */
  REGISTER_HAS_OPEN_SHIFT: 'errors.cashRegisters.registerHasOpenShift',
  /** Archiving a register whose `lastClosedCash > 0` — withdraw it first (§4.2, S7). */
  REGISTER_HAS_CASH: 'errors.cashRegisters.registerHasCash',
  /** Archiving a register with `PENDING` supplier payments (§4.2, S7). */
  REGISTER_HAS_SUPPLIER_PAYMENTS: 'errors.cashRegisters.registerHasSupplierPayments',
  /** Archiving a branch's last active register (§4.2, T21). */
  REGISTER_LAST: 'errors.cashRegisters.registerLast',
  /** "Retirar efectivo" for more than `CashRegister.lastClosedCash` (§4.17). */
  WITHDRAWAL_EXCEEDS_AVAILABLE_CASH: 'errors.cashRegisters.withdrawalExceedsAvailableCash',
  /** POS sale, `REQUIRED`, an employee without an open shift (§4.0 resolver). */
  SHIFT_REQUIRED: 'errors.cashRegisters.shiftRequired',
  /** Cash collected or handed out without an open shift, an employee (§4.0 resolver, P3 (b)). */
  SHIFT_REQUIRED_FOR_CASH: 'errors.cashRegisters.shiftRequiredForCash',
  /** The POS sale's branch isn't the one the open shift belongs to (§4.0 resolver). */
  SHIFT_OTHER_BRANCH: 'errors.cashRegisters.shiftOtherBranch',
  /** The screen's idea of the open shift differs from the server's: the POS reloads (§4.0 resolver). */
  SHIFT_CHANGED: 'errors.cashRegisters.shiftChanged',
  /** Changing or voiding a payment of someone else's OPEN shift, not being a supervisor (R6, §4.9). */
  SHIFT_PAYMENT_LOCKED: 'errors.cashRegisters.shiftPaymentLocked',
  /** Changing or voiding a payment of a CLOSED shift, not being the owner or a supervisor (R6, §4.9). */
  SHIFT_CLOSED_PAYMENT_LOCKED: 'errors.cashRegisters.shiftClosedPaymentLocked',
  /** A change to a CLOSED shift's payment or movement without a reason (§4.7, §4.9). */
  ADJUSTMENT_REASON_REQUIRED: 'errors.cashRegisters.adjustmentReasonRequired',
  /** A local refund or the deposit given back without saying where the money comes from (§4.10). */
  REFUND_CASH_SOURCE_REQUIRED: 'errors.cashRegisters.refundCashSourceRequired',
  /** Correcting the count of a shift that isn't `CLOSED` (spec §4.6, stage 13). */
  SHIFT_NOT_CLOSED: 'errors.cashRegisters.shiftNotClosed',
  /** An off-drawer expense with an income category or `CLOSING_WITHDRAWAL` (spec §4.15, stage 18). */
  STORE_EXPENSE_CATEGORY_INVALID: 'errors.cashRegisters.storeExpenseCategoryInvalid',
  /** An off-drawer expense's `spentAt` that isn't a `YYYY-MM-DD` day of the calendar (stage 18). */
  STORE_EXPENSE_DATE_INVALID: 'errors.cashRegisters.storeExpenseDateInvalid',
  /** An off-drawer expense dated after today in Argentina (stage 18, Horacio 2026-11-15). */
  STORE_EXPENSE_DATE_FUTURE: 'errors.cashRegisters.storeExpenseDateFuture',
  /** The receipt URL isn't a file of the `receipts` bucket in this store's folder (stage 18). */
  STORE_EXPENSE_RECEIPT_INVALID: 'errors.cashRegisters.storeExpenseReceiptInvalid',
  STORE_EXPENSE_DESCRIPTION_TOO_LONG: 'errors.cashRegisters.storeExpenseDescriptionTooLong',
  /** No off-drawer expense with this id in this store (stage 18). */
  STORE_EXPENSE_NOT_FOUND: 'errors.cashRegisters.storeExpenseNotFound',
  /** Voiding an off-drawer expense that is already void (spec §4.15). */
  STORE_EXPENSE_ALREADY_VOIDED: 'errors.cashRegisters.storeExpenseAlreadyVoided',
  /** No supplier payment with this id in this store (spec §4.8, stage 16). */
  SUPPLIER_PAYMENT_NOT_FOUND: 'errors.cashRegisters.supplierPaymentNotFound',
  /** Correcting, cancelling or paying a supplier payment that is not `PENDING` anymore (spec §4.8). */
  SUPPLIER_PAYMENT_NOT_PENDING: 'errors.cashRegisters.supplierPaymentNotPending',
  /** Paying a supplier payment when its register has no `OPEN` shift (spec §4.8, P1). */
  SUPPLIER_PAYMENT_SHIFT_REQUIRED: 'errors.cashRegisters.supplierPaymentShiftRequired',
  /** Voiding the expense of a paid supplier payment whose register is archived (spec §4.8, P5). */
  SUPPLIER_PAYMENT_REGISTER_ARCHIVED: 'errors.cashRegisters.supplierPaymentRegisterArchived',
} as const;

export const CASH_REGISTERS_SUCCESS_MESSAGES = {
  SHIFT_OPENED: 'success.cashRegisters.shiftOpened',
  REGISTERS_FETCHED: 'success.cashRegisters.registersFetched',
  SHIFT_FETCHED: 'success.cashRegisters.shiftFetched',
  SHIFT_REVEALED: 'success.cashRegisters.shiftRevealed',
  SHIFT_CLOSED: 'success.cashRegisters.shiftClosed',
  MOVEMENT_CREATED: 'success.cashRegisters.movementCreated',
  MOVEMENT_VOIDED: 'success.cashRegisters.movementVoided',
  SUPPLIER_NAMES_FETCHED: 'success.cashRegisters.supplierNamesFetched',
  SETTINGS_UPDATED: 'success.cashRegisters.settingsUpdated',
  REGISTER_CREATED: 'success.cashRegisters.registerCreated',
  REGISTER_RENAMED: 'success.cashRegisters.registerRenamed',
  REGISTER_ARCHIVED: 'success.cashRegisters.registerArchived',
  CASH_WITHDRAWN: 'success.cashRegisters.cashWithdrawn',
  CASH_CONTRIBUTED: 'success.cashRegisters.cashContributed',
  REFUND_CASH_CHECKED: 'success.cashRegisters.refundCashChecked',
  SHIFTS_FETCHED: 'success.cashRegisters.shiftsFetched',
  COUNT_CORRECTED: 'success.cashRegisters.countCorrected',
  STORE_EXPENSE_CREATED: 'success.cashRegisters.storeExpenseCreated',
  STORE_EXPENSE_VOIDED: 'success.cashRegisters.storeExpenseVoided',
  /** Stage 19: a shift operation queued without connection reached the server (applied or not). */
  OFFLINE_OPERATION_SYNCED: 'success.cashRegisters.offlineOperationSynced',
  SUPPLIER_PAYMENT_ASSIGNED: 'success.cashRegisters.supplierPaymentAssigned',
  SUPPLIER_PAYMENT_UPDATED: 'success.cashRegisters.supplierPaymentUpdated',
  SUPPLIER_PAYMENT_PAID: 'success.cashRegisters.supplierPaymentPaid',
  SUPPLIER_PAYMENT_CANCELLED: 'success.cashRegisters.supplierPaymentCancelled',
} as const;
