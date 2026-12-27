export type PosDataSource = 'server' | 'snapshot' | 'empty'

/** What the request for POS data came back with (see `decidePosDataSource`). */
export type PosServerAnswer = 'ok' | 'refused' | 'no-response'

export interface DecidePosDataSourceInput {
  /**
   * `ok`: the server answered with data. `refused`: it answered with a business error (no access, store closed...).
   * `no-response`: the request threw (no network, timeout, 5xx outside the action wrapper).
   */
  answer: PosServerAnswer
  /** The saved copy, if there is one. */
  snapshot: { ownerId: string; savedAt: string } | null
  /** The person of the local session (`getQueueOwnerId`). */
  currentOwnerId: string | null
}

/**
 * Decide POS Data Source (spec 4.6)
 *
 * Where the POS takes its data from:
 * - `server`: the server answered well. Nothing else is considered.
 * - `snapshot`: only when the request got no response, there is a saved copy and it belongs to the same person.
 * - `empty`: no response and nothing usable saved ("connect once to have data saved").
 *
 * A refusal never falls back to the saved copy: the server just said the person may not see it, so the POS shows
 * the error it always showed (`empty` here only means "nothing to use", the caller keeps its own error state).
 */
export function decidePosDataSource(input: DecidePosDataSourceInput): PosDataSource {
  if (input.answer === 'ok') {
    return 'server'
  }

  if (input.answer === 'refused') {
    return 'empty'
  }

  const { snapshot, currentOwnerId } = input

  if (snapshot && currentOwnerId !== null && snapshot.ownerId === currentOwnerId) {
    return 'snapshot'
  }

  return 'empty'
}
