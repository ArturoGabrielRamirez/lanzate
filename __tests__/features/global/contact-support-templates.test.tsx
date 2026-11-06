/**
 * Contact Support Email Templates Tests
 *
 * Focused tests verifying that ContactNotificationEmail and ReplyEmail
 * render the correct content and produce valid base64url reply URLs.
 *
 * Uses @react-email/render (async) to avoid renderToStaticMarkup Suspense issues.
 */

import { render } from '@react-email/render';
import { describe, it, expect } from 'bun:test';

import { APP_URL } from '@/features/global/components/email-templates/constants';
import { ContactNotificationEmail } from '@/features/global/components/email-templates/ContactNotificationEmail';
import { ReplyEmail } from '@/features/global/components/email-templates/ReplyEmail';

describe('ContactNotificationEmail template', () => {
  const defaultProps = {
    name: 'Juan Pérez',
    email: 'juan@example.com',
    category: 'technical',
    message: 'Tengo un problema con mi tienda.',
  };

  it('renders the user name and email in the output', async () => {
    const html = await render(ContactNotificationEmail(defaultProps));
    expect(html).toContain('Juan Pérez');
    expect(html).toContain('juan@example.com');
  });

  it('renders the user message content', async () => {
    const html = await render(ContactNotificationEmail(defaultProps));
    expect(html).toContain('Tengo un problema con mi tienda.');
  });

  it('renders the correct category label for technical category', async () => {
    const html = await render(ContactNotificationEmail(defaultProps));
    expect(html).toContain('Problema técnico');
  });

  it('builds a valid base64url reply URL in the reply button href', async () => {
    const html = await render(ContactNotificationEmail(defaultProps));

    // Extract the href from the rendered HTML — reply URL contains ?data= and starts with APP_URL,
    // which is NEXT_PUBLIC_APP_URL when set (so it changes by environment)
    const hrefMatch = html.match(/href="([^"]*reply\?data=[^"]*)"/);
    expect(hrefMatch).toBeTruthy();

    const replyUrl = hrefMatch![1];
    expect(replyUrl.startsWith(`${APP_URL}/en/reply?data=`)).toBe(true);

    // Extract and verify the base64url data param
    const dataParam = replyUrl.replace(`${APP_URL}/en/reply?data=`, '');

    // Must use URL-safe chars — no +, /, or = padding
    expect(dataParam).not.toContain('+');
    expect(dataParam).not.toContain('/');
    expect(dataParam).not.toContain('=');

    // Decode back to verify round-trip integrity
    const base64 = dataParam.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(Buffer.from(base64, 'base64').toString());
    expect(decoded.email).toBe('juan@example.com');
    expect(decoded.name).toBe('Juan Pérez');
    expect(decoded.category).toBe('technical');
    expect(decoded.message).toBe('Tengo un problema con mi tienda.');
  });
});

describe('ReplyEmail template', () => {
  const defaultProps = {
    recipientName: 'María García',
    category: 'billing',
    originalMessage: 'Quiero cancelar mi suscripción.',
    replyMessage: 'Hola María, te ayudamos con eso ahora mismo.',
    agentName: 'Carlos - Soporte Lanzate',
  };

  it('renders the reply message content', async () => {
    const html = await render(ReplyEmail(defaultProps));
    expect(html).toContain('Hola María, te ayudamos con eso ahora mismo.');
  });

  it('renders the agent name in the signature', async () => {
    const html = await render(ReplyEmail(defaultProps));
    // The signature is shown in uppercase
    expect(html).toContain('CARLOS - SOPORTE LANZATE');
  });

  it('renders the original message in the quoted block', async () => {
    const html = await render(ReplyEmail(defaultProps));
    expect(html).toContain('Quiero cancelar mi suscripción.');
  });

  it('uses fallback agent name when agentName is not provided', async () => {
    const html = await render(ReplyEmail({
      recipientName: 'Ana',
      originalMessage: 'Mensaje original.',
      replyMessage: 'Respuesta del equipo.',
    }));
    expect(html).toContain('EL EQUIPO DE LANZATE');
  });
});
