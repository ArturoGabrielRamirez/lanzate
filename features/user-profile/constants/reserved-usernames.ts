/**
 * Reserved Usernames
 *
 * Usernames nobody can register — not even by auto-generation at signup
 * (generateUsername derives a candidate straight from the email's local
 * part, with no awareness of this list on its own; create-user.service.ts
 * is what actually enforces it, same split as generateUsername/createUserService
 * already have for plain DB collisions).
 *
 * Every public profile defaults to visible (`User.profileIsPublic = true`)
 * at `/u/<username>`, so an unprotected username is an impersonation/
 * phishing vector the same way an unprotected store subdomain is — see
 * RESERVED_SUBDOMAINS (features/subdomain/constants/reserved-subdomains.ts),
 * which this list deliberately mirrors in spirit (platform/infra terms +
 * "official-sounding" terms), adapted for a personal profile handle instead
 * of a storefront subdomain.
 *
 * Starter list — extend as needed, no need to touch anything else when adding entries.
 */
export const RESERVED_USERNAMES = [
  'admin',
  'administrator',
  'root',
  'system',
  'moderator',
  'mod',
  'staff',
  'team',
  'owner',
  'lanzate',
  'lanzateapp',
  'official',
  'oficial',
  'support',
  'soporte',
  'help',
  'ayuda',
  'contact',
  'contacto',
  'info',
  'security',
  'seguridad',
  'abuse',
  'legal',
  'privacy',
  'privacidad',
  'terms',
  'terminos',
  'billing',
  'facturacion',
  'pagos',
  'payments',
  'api',
  'www',
  'app',
  'dashboard',
  'auth',
  'login',
  'signup',
  'register',
  'account',
  'cuenta',
  'null',
  'undefined',
  'anonymous',
  'anonimo',
  'deleted',
  'test',
  'demo',
];
