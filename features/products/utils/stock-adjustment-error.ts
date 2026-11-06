import type { MessageValues } from '@/features/global/types'

/**
 * A rejected stock adjustment that carries i18n values (which branch, how many
 * units) — actionWrapper forwards `messageValues` to the screen.
 */
export function stockAdjustmentError(messageKey: string, messageValues?: MessageValues): Error {
  return Object.assign(new Error(messageKey), { messageValues })
}
