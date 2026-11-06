/** Most units that can be added or taken out in a single adjustment. */
export const INVENTORY_ADJUST_MAX_UNITS = 1000000;

/** Why the stock changed — required, stored on the MANUAL_ADJUSTMENT movement's metadata. */
export const STOCK_ADJUSTMENT_REASONS = ['STOCK_RECEIVED', 'COUNT_CORRECTION', 'DAMAGE_OR_LOSS', 'OTHER'] as const;

export const STOCK_ADJUSTMENT_DEFAULT_REASON = 'STOCK_RECEIVED';

/** i18n key (under products.stockAdjust.reasons) per reason. */
export const STOCK_ADJUSTMENT_REASON_LABEL_KEYS = {
  STOCK_RECEIVED: 'stockReceived',
  COUNT_CORRECTION: 'countCorrection',
  DAMAGE_OR_LOSS: 'damageOrLoss',
  OTHER: 'other',
} as const;

/** Longest note a person can leave when adjusting the stock of a variant. */
export const STOCK_ADJUSTMENT_NOTE_MAX_LENGTH = 500;

/** Note on the movement when Navi (the AI assistant) changes stock. */
export const NAVI_STOCK_ADJUSTMENT_NOTE = 'Navi';
