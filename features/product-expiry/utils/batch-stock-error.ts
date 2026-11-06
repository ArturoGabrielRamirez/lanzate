import type { MessageValues } from '@/features/global/types';

/**
 * Batch Stock Error
 *
 * A rejection of a stock ↔ lots correction that carries i18n values
 * (available units, reserved units…) — actionWrapper forwards them to the screen.
 */
export class BatchStockError extends Error {
  readonly messageValues?: MessageValues;

  constructor(messageKey: string, messageValues?: MessageValues) {
    super(messageKey);
    this.name = 'BatchStockError';
    this.messageValues = messageValues;
  }
}
