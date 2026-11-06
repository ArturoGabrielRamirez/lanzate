/** OrderCancellation.reasonCode of an online order cancelled because its reservation expired (block 3). */
export const RESERVATION_EXPIRED_REASON = 'RESERVATION_EXPIRED'

/** The job leaves this margin after a deadline, so a payment approved right at the limit can arrive. */
export const RESERVATION_EXPIRY_GRACE_MS = 5 * 60 * 1000

/** Orders cancelled per run of the expiry job (each in its own transaction). */
export const RESERVATION_EXPIRY_BATCH_SIZE = 100
