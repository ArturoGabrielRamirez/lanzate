/**
 * Reserved Subdomains
 *
 * Subdomain names a new store can never register — platform/infra terms
 * (would be confusing or could collide with a future platform route) and
 * terms that read as "official" and are an obvious phishing/social-
 * engineering vector if a store claimed them (e.g. a storefront at
 * soporte.lanzate.app or pagos.lanzate.app).
 *
 * `www` is already excluded at the routing layer (never treated as a
 * storefront subdomain — see extractSubdomain) but is listed here too so a
 * store can't register it and end up permanently unreachable.
 *
 * Starter list — extend as needed, no need to touch anything else when adding entries.
 */
export const RESERVED_SUBDOMAINS = [
  'www',
  'api',
  'admin',
  'app',
  'dashboard',
  'mail',
  'ftp',
  'smtp',
  'cdn',
  'assets',
  'static',
  'media',
  'images',
  'docs',
  'blog',
  'status',
  'support',
  'help',
  'soporte',
  'ayuda',
  'pagos',
  'payments',
  'checkout',
  'billing',
  'facturacion',
  'cuenta',
  'account',
  'auth',
  'login',
  'signup',
  'register',
  'dev',
  'staging',
  'test',
  'demo',
  'sandbox',
  'beta',
  'internal',
  'secure',
  'portal',
];
