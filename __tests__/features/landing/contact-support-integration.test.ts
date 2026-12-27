/**
 * Contact Support Integration Tests
 *
 * Gap-filling tests covering:
 * - End-to-end contact form flow: submit → email fires with correct recipient,
 *   replyTo, and subject line
 * - base64url encode → decode round-trip (ContactNotificationEmail → ReplyPage)
 *
 * These complement the focused unit tests in the other test files.
 */

import { render } from '@react-email/render';
import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { ContactNotificationEmail } from '@/features/global/components/email-templates/ContactNotificationEmail';
import { LANZATE_AGENTS } from '@/features/layout/constants/lanzate-agents';

// ---------------------------------------------------------------------------
// Mock Resend before any imports to capture all email.send() calls
// ---------------------------------------------------------------------------

const mockSend = mock(async (_input: unknown): Promise<unknown> => ({
  data: { id: 'email-id' },
  error: null,
}));

mock.module('resend', () => ({
  Resend: class MockResend {
    emails = { send: mockSend };
  },
}));

// The reply action needs an agent session (stage 4 of restrict-unauthenticated-actions)
const requireAuth = mock(async (): Promise<unknown> => ({
  dbUser: { id: 'agent-1', email: LANZATE_AGENTS[0] },
}));

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { requireAuth }));

const { sendContactMessageAction } = await import(
  '@/features/landing/actions/send-contact-message.action'
);
const { sendSupportReplyAction } = await import(
  '@/features/landing/actions/send-support-reply.action'
);
const { EMAIL_SUPPORT, EMAIL_SUPPORT_RECIPIENTS } = await import('@/features/global/constants/email.constants');
const { APP_URL } = await import('@/features/global/components/email-templates/constants');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Wait a tick so fire-and-forget promises have a chance to run.
 */
function flushPromises() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// ---------------------------------------------------------------------------
// End-to-end: Contact form submission → email dispatch
// ---------------------------------------------------------------------------

describe('End-to-end: contact form → email dispatch', () => {
  beforeEach(() => {
    mockSend.mockReset();
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: { id: 'email-id' },
      error: null,
    }));
  });

  it('fires email to EMAIL_SUPPORT with correct replyTo after valid submission', async () => {
    const result = await sendContactMessageAction({
      name: 'Ana López',
      email: 'ana@example.com',
      category: 'billing',
      message: 'Quiero cancelar mi suscripción y necesito ayuda.',
    });

    // Action must succeed regardless of email outcome
    expect(result.hasError).toBe(false);

    // Allow fire-and-forget to flush
    await flushPromises();

    expect(mockSend).toHaveBeenCalledTimes(1);
    const callArg = mockSend.mock.calls[0][0] as Record<string, unknown>;

    // Recipients are the support address, plus SUPPORT_ADMIN_EMAIL when that env var is set
    expect(callArg.to).toEqual(EMAIL_SUPPORT_RECIPIENTS);
    expect(callArg.to).toContain(EMAIL_SUPPORT);

    // reply_to must be the user's email so agents can reply from their client
    expect(callArg.reply_to).toBe('ana@example.com');

    // Subject must contain the category label
    expect(typeof callArg.subject).toBe('string');
    expect((callArg.subject as string)).toContain('Cuenta y facturación');
  });

  it('returns success immediately even if email send fails', async () => {
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: null,
      error: { message: 'API quota exceeded', name: 'rate_limit_error' },
    }));

    const result = await sendContactMessageAction({
      name: 'Pedro Ruiz',
      email: 'pedro@example.com',
      category: 'general',
      message: 'Una consulta general sobre los planes de precios.',
    });

    // User success must never depend on email delivery
    expect(result.hasError).toBe(false);
    expect(result.message).toBe('sections.contact.form.success');
  });

  it('fires email with correct subject for each category', async () => {
    const cases: Array<{ category: string; expectedLabel: string }> = [
      { category: 'technical', expectedLabel: 'Problema técnico' },
      { category: 'ecommerce', expectedLabel: 'E-commerce y ventas' },
      { category: 'integrations', expectedLabel: 'Integraciones' },
    ];

    for (const { category, expectedLabel } of cases) {
      mockSend.mockReset();
      mockSend.mockImplementation(async (): Promise<unknown> => ({
        data: { id: 'email-id' },
        error: null,
      }));

      await sendContactMessageAction({
        name: 'Test User',
        email: 'test@example.com',
        category,
        message: 'Mensaje de prueba con suficiente longitud para pasar validación.',
      });

      await flushPromises();

      const callArg = mockSend.mock.calls[0][0] as Record<string, unknown>;
      expect((callArg.subject as string)).toContain(expectedLabel);
    }
  });
});

// ---------------------------------------------------------------------------
// End-to-end: Reply action → correct recipient
// ---------------------------------------------------------------------------

describe('End-to-end: reply action → email dispatch', () => {
  beforeEach(() => {
    requireAuth.mockReset();
    requireAuth.mockImplementation(async () => ({
      dbUser: { id: 'agent-1', email: LANZATE_AGENTS[0] },
    }));
    mockSend.mockReset();
    mockSend.mockImplementation(async (): Promise<unknown> => ({
      data: { id: 'email-id' },
      error: null,
    }));
  });

  it('fires reply email directly to the user (not to EMAIL_SUPPORT)', async () => {
    const result = await sendSupportReplyAction({
      recipientEmail: 'customer@example.com',
      recipientName: 'Cliente',
      category: 'general',
      originalMessage: 'Mensaje original del cliente sobre un tema general importante.',
      replyMessage: 'Hola Cliente, gracias por contactarnos. Te ayudamos con tu consulta ahora mismo.',
      agentName: 'Soporte Lanzate',
    });

    expect(result.hasError).toBe(false);

    await flushPromises();

    expect(mockSend).toHaveBeenCalledTimes(1);
    const callArg = mockSend.mock.calls[0][0] as Record<string, unknown>;

    // Reply goes to the original user, never to the support inbox
    expect(callArg.to).toBe('customer@example.com');
    expect(callArg.to).not.toBe(EMAIL_SUPPORT);

    // Subject must indicate it's a reply
    expect((callArg.subject as string)).toContain('Re:');
  });
});

// ---------------------------------------------------------------------------
// base64url encode → decode round-trip
// ---------------------------------------------------------------------------

describe('base64url encode → decode round-trip', () => {
  it('ContactNotificationEmail encodes data that Buffer.from(x, base64url) can decode', async () => {
    const originalData = {
      name: 'Lucía Fernández',
      email: 'lucia@example.com',
      category: 'subdomain',
      message: 'Necesito ayuda con mi subdominio personalizado.',
    };

    const html = await render(ContactNotificationEmail(originalData));

    // Extract the data param from the reply URL
    const hrefMatch = html.match(/href="([^"]*reply\?data=[^"]*)"/);
    expect(hrefMatch).toBeTruthy();

    const replyUrl = hrefMatch![1];
    const dataParam = replyUrl.replace(`${APP_URL}/en/reply?data=`, '');

    // Simulate what the server does in ReplyPage
    const decoded = JSON.parse(Buffer.from(dataParam, 'base64url').toString());

    expect(decoded.email).toBe(originalData.email);
    expect(decoded.name).toBe(originalData.name);
    expect(decoded.category).toBe(originalData.category);
    expect(decoded.message).toBe(originalData.message);
  });

  it('handles special characters in message without breaking the round-trip', async () => {
    const originalData = {
      name: 'José & María',
      email: 'jose+maria@example.com',
      category: 'technical',
      message: 'Tengo un error con código: 500 <internal/error> & más detalles.',
    };

    const html = await render(ContactNotificationEmail(originalData));

    const hrefMatch = html.match(/href="([^"]*reply\?data=[^"]*)"/);
    expect(hrefMatch).toBeTruthy();

    const replyUrl = hrefMatch![1];
    const dataParam = replyUrl.replace(`${APP_URL}/en/reply?data=`, '');

    // URL param must be safe (no + or / which could break URL parsing)
    expect(dataParam).not.toContain('+');
    expect(dataParam).not.toContain('/');

    // Must decode back intact via Buffer base64url
    const decoded = JSON.parse(Buffer.from(dataParam, 'base64url').toString());
    expect(decoded.name).toBe(originalData.name);
    expect(decoded.message).toBe(originalData.message);
  });

  it('decoded data matches the expected shape for SupportReplyForm defaultValues', async () => {
    const originalData = {
      name: 'Carlos Gómez',
      email: 'carlos@example.com',
      category: 'products',
      message: 'Mis productos no se están mostrando en la tienda.',
    };

    const html = await render(ContactNotificationEmail(originalData));
    const hrefMatch = html.match(/href="([^"]*reply\?data=[^"]*)"/);
    const dataParam = hrefMatch![1].replace(`${APP_URL}/en/reply?data=`, '');

    // Simulate what ReplyPage does: Buffer.from(dataParam, 'base64url')
    const decoded = JSON.parse(Buffer.from(dataParam, 'base64url').toString());

    // Verify the decoded shape maps correctly to SupportReplyForm defaultValues
    const defaultValues = {
      recipientEmail: decoded.email ?? '',
      recipientName: decoded.name ?? '',
      category: decoded.category ?? '',
      originalMessage: decoded.message ?? '',
    };

    expect(defaultValues.recipientEmail).toBe('carlos@example.com');
    expect(defaultValues.recipientName).toBe('Carlos Gómez');
    expect(defaultValues.category).toBe('products');
    expect(defaultValues.originalMessage).toBe('Mis productos no se están mostrando en la tienda.');
  });
});
