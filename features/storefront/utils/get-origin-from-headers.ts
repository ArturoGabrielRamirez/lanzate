import { DEFAULT_REQUEST_HOST } from '@/features/storefront/constants/origin.constants';

function firstValue(value: string | null): string {
  return value?.split(',')[0].trim() ?? '';
}

/**
 * Get Origin From Headers
 *
 * "https://mystore.lanzate.app" — the origin the browser actually asked for,
 * from `x-forwarded-host ?? host` (first value of a list, lowercase) and
 * `x-forwarded-proto` (or http on localhost / 127.0.0.1 / *.localhost, https
 * elsewhere). Pure. `request.url` is not a reliable source of the host in
 * Next 16 outside Vercel, so route handlers use this instead.
 */
export function getOriginFromHeaders(headers: Pick<Headers, 'get'>): string {
  const host = (firstValue(headers.get('x-forwarded-host')) || firstValue(headers.get('host')) || DEFAULT_REQUEST_HOST).toLowerCase();
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.split(':')[0].endsWith('.localhost');
  const protocol = firstValue(headers.get('x-forwarded-proto')) || (isLocal ? 'http' : 'https');
  return `${protocol}://${host}`;
}
