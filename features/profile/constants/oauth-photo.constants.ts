export const OAUTH_PHOTO_ALLOWED_HOSTS = [
  'lh3.googleusercontent.com',
  'platform-lookaside.fbsbx.com',
  'graph.facebook.com',
];

/**
 * Hosts (exact or domain suffix) accepted only as the target of a redirect.
 * `graph.facebook.com/<id>/picture` answers with a redirect to the Meta image
 * CDN (`scontent-*.fbcdn.net`), which is not a valid direct source.
 * Add `fbsbx.com` / `googleusercontent.com` (preferably the exact host seen)
 * only if manual testing shows they are needed.
 */
export const OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES = ['fbcdn.net'];

/** Maximum size of a proxied profile photo (2 MiB). */
export const OAUTH_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** Maximum number of redirects followed by hand. */
export const OAUTH_PHOTO_MAX_REDIRECTS = 3;

/** Timeout applied to each upstream request (per hop). */
export const OAUTH_PHOTO_FETCH_TIMEOUT_MS = 5000;

/** SVG is excluded on purpose: it can carry scripts. */
export const OAUTH_PHOTO_ALLOWED_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];
