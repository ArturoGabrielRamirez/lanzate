/**
 * Email constants used across all transactional email sends.
 */

export const EMAIL_FROM = 'Lanzate <hola@mail.lanzate.app>';

/**
 * Lanzate support inbox — all contact form submissions are sent here.
 * SUPPORT_ADMIN_EMAIL (optional env var) adds a personal inbox as CC
 * and is used as replyTo on support replies so the user's response
 * comes back to the agent's inbox directly.
 */
export const EMAIL_SUPPORT = 'soporte@mail.lanzate.app';
export const EMAIL_SUPPORT_RECIPIENTS: string[] = [
  EMAIL_SUPPORT,
  ...(process.env.SUPPORT_ADMIN_EMAIL ? [process.env.SUPPORT_ADMIN_EMAIL] : []),
];
export const EMAIL_SUPPORT_REPLY = process.env.SUPPORT_ADMIN_EMAIL ?? EMAIL_SUPPORT;
