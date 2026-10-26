import type { MessageValues } from '@/features/global/types'

/**
 * POS Order Error
 *
 * Business-rule rejection raised while confirming a POS sale (price changed,
 * payment insufficient, below minimum…). Carries i18n values so the action can
 * return them to the screen — actionWrapper alone only forwards the message key.
 */
export class PosOrderError extends Error {
  readonly messageValues?: MessageValues

  constructor(messageKey: string, messageValues?: MessageValues) {
    super(messageKey)
    this.name = 'PosOrderError'
    this.messageValues = messageValues
  }
}
