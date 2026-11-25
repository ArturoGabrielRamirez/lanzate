import { randomInt } from 'node:crypto'

import {
  WITHDRAWAL_CODE_ALPHABET,
  WITHDRAWAL_CODE_LENGTH,
  WITHDRAWAL_CODE_PREFIX,
} from '@/features/withdrawal-requests/constants/withdrawal-request.constants'

/** "ARR-" plus random characters from an alphabet without look-alikes (the buyer keeps this code as proof). */
export function generateWithdrawalCode(): string {
  let suffix = ''
  for (let i = 0; i < WITHDRAWAL_CODE_LENGTH; i++) {
    suffix += WITHDRAWAL_CODE_ALPHABET[randomInt(WITHDRAWAL_CODE_ALPHABET.length)]
  }
  return `${WITHDRAWAL_CODE_PREFIX}${suffix}`
}
