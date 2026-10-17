/**
 * Email constants used across all transactional email sends.
 */

export const EMAIL_FROM = 'Lanzate <noreply@mail.lanzate.app>';

/**
 * Lanzate support inbox — all contact form submissions are sent here.
 * SUPPORT_ADMIN_EMAIL (optional env var) adds a personal inbox as CC.
 */
export const EMAIL_SUPPORT = 'soporte@mail.lanzate.app';
export const EMAIL_SUPPORT_RECIPIENTS: string[] = [
  EMAIL_SUPPORT,
  ...(process.env.SUPPORT_ADMIN_EMAIL ? [process.env.SUPPORT_ADMIN_EMAIL] : []),
];
