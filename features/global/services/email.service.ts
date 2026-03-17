/**
 * Email Service
 *
 * Provides a reusable sendEmail function backed by Resend.
 * All email sends across the application go through this single function.
 *
 * Usage pattern (fire-and-forget in server actions):
 * ```ts
 * try {
 *   void sendEmail({ to, subject, react: MyTemplate({ ...props }) });
 * } catch (e) {
 *   console.error('[actionName] Email send error:', e);
 * }
 * ```
 */

import { Resend } from 'resend';

import type { SendEmailInput } from '@/features/global/types/email.types';

/**
 * From address used for all outgoing emails.
 */
export const EMAIL_FROM = 'Lanzate <noreply@lanzate.app>';

/**
 * Sends a transactional email via Resend.
 * Resend is initialized lazily inside the function to avoid module-load errors
 * in test environments where RESEND_API_KEY is not set.
 *
 * @param input - Recipient, subject line, and a rendered React email component
 * @returns The Resend API response data
 * @throws When Resend returns an error response
 *
 * @example
 * ```ts
 * const data = await sendEmail({
 *   to: 'user@example.com',
 *   subject: '¡Bienvenido a Lanzate!',
 *   react: WelcomeEmail({ email: 'user@example.com' }),
 * });
 * ```
 */
export async function sendEmail({ to, subject, react }: SendEmailInput) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: EMAIL_FROM,
    to,
    subject,
    react,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data;
}
