import type { StoreSessionRequestBase } from '@/features/auth/types/store-session.types';
import { getOriginFromHeaders } from '@/features/storefront/utils/get-origin-from-headers';

/**
 * Read Store Session Request Base
 *
 * Host and origin of a request for the store session routes, from the
 * headers (never request.url, see spec 4.0.8). `headerMismatch` is only for a
 * diagnostic log: it is true when request.url carries another host. Never
 * throws: a header that cannot be parsed gives an empty host and origin, so
 * every step falls into its safe exit. `host` and `origin` come from the same
 * parse (the origin is normalized, never the raw header text).
 */
export function readStoreSessionRequestBase(
  headers: Pick<Headers, 'get'>,
  requestUrl: string,
): StoreSessionRequestBase {
  let host = '';
  let origin = '';
  try {
    const url = new URL(getOriginFromHeaders(headers));
    host = url.host.toLowerCase();
    origin = url.origin;
  } catch {
    return { host: '', origin: '', headerMismatch: false };
  }

  let headerMismatch = false;
  try {
    headerMismatch = new URL(requestUrl).host.toLowerCase() !== host;
  } catch {
    headerMismatch = false;
  }

  return { host, origin, headerMismatch };
}
