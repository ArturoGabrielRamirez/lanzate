/**
 * True when the order was placed with the same email the buyer wrote in the
 * request (no case, no spaces). Without an email on the order there is nothing
 * to compare, so it never matches: the request stays unverified.
 */
export function isOrderEmailMatch(orderEmail: string | null, requestEmail: string): boolean {
  if (!orderEmail) return false
  return orderEmail.trim().toLowerCase() === requestEmail.trim().toLowerCase()
}
