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
  /** Another shift is already open on this register. */
  REGISTER_IN_USE: 'errors.cashRegisters.registerInUse',
  /** This person already has an open shift at this store (one per person per store, Q4). */
  SHIFT_ALREADY_OPEN: 'errors.cashRegisters.shiftAlreadyOpen',
  /** The opening count differs from the expected and no reason was given. */
  OPENING_REASON_REQUIRED: 'errors.cashRegisters.openingReasonRequired',
  /** Amount with more than two decimals, or over `CASH_AMOUNT_MAX`. */
  AMOUNT_INVALID: 'errors.cashRegisters.amountInvalid',
  REASON_TOO_LONG: 'errors.cashRegisters.reasonTooLong',
  INVALID_REFERENCE: 'errors.cashRegisters.invalidReference',
  /**
   * A cash-registers transaction's `SET LOCAL lock_timeout` wait expired
   * (spec §4.0). Reserved: nothing yet catches the underlying Prisma error
   * and maps it to this key, the same gap every `STOCK_TRANSACTION_OPTIONS`
   * caller in `features/sales` already has.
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
} as const;
