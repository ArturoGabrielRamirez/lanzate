import {
  OAUTH_PHOTO_ALLOWED_HOSTS,
  OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES,
} from '@/features/profile/constants/oauth-photo.constants';

interface IsAllowedOauthPhotoUrlOptions {
  /** When true, redirect-only hosts are accepted too (used for redirect hops). */
  allowRedirectHosts?: boolean;
}

/**
 * Single validation used for the initial `src` and for every redirect hop:
 * https only, no explicit port, no credentials, and the `hostname` must be an
 * allowed origin (or, for hops, a redirect-only host or suffix).
 */
export function isAllowedOauthPhotoUrl(
  url: URL,
  { allowRedirectHosts = false }: IsAllowedOauthPhotoUrlOptions = {}
): boolean {
  if (url.protocol !== 'https:') return false;
  if (url.port !== '') return false;
  if (url.username !== '' || url.password !== '') return false;

  const hostname = url.hostname.toLowerCase();
  if (OAUTH_PHOTO_ALLOWED_HOSTS.includes(hostname)) return true;

  if (!allowRedirectHosts) return false;
  return OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES.some(
    (suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`)
  );
}
