/**
 * WhatsappConnectCard (settings reorganization, stage 8)
 *
 * All the texts come from `store.settings.general.whatsapp` (es and en): title, description, "Direct link",
 * "Copy link", "Copied!" after copying (only navigator.clipboard is replaced), the aria-labels (the QR one with
 * the subdomain) and the quota counter with ICU plural (0 and 2 -> other, 1 -> one). Without the phone number
 * variable the card renders nothing.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { NextIntlClientProvider } from 'next-intl';

import { cleanup, fireEvent, render, waitFor } from '@/__tests__/helpers/render-with-intl';
import { WhatsappConnectCard } from '@/features/whatsapp-bot/components/whatsapp-connect-card';
import { buildDeepLink } from '@/features/whatsapp-bot/utils';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import type { ReactElement } from 'react';

const originalNumber = process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER;
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const writeText = mock(async (_text: string) => {});
// happy-dom has no 2d canvas context, so the QR drawing logs a caught error; keep the output clean.
const originalConsoleError = console.error;

beforeEach(() => {
  process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER = '5491100000000';
  writeText.mockClear();
  console.error = () => {};
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});

afterEach(() => {
  cleanup();
  console.error = originalConsoleError;
  if (originalNumber === undefined) delete process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER;
  else process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER = originalNumber;
  if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
  else delete (navigator as unknown as Record<string, unknown>).clipboard;
});

type Locale = 'es' | 'en';
const MESSAGES = { es, en };

function renderCard(locale: Locale, remaining: number | null = 5) {
  const quotaStatus = remaining === null ? null : ({ remaining } as never);
  const ui: ReactElement = <WhatsappConnectCard storeSubdomain="lo-de-mauri" quotaStatus={quotaStatus} />;
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="UTC">
      {ui}
    </NextIntlClientProvider>,
  );
}

describe('WhatsappConnectCard: sin número', () => {
  it('no renderiza nada si falta NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER', () => {
    delete process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER;
    const { container } = renderCard('es');
    expect(container.firstChild).toBeNull();
  });
});

describe.each(['es', 'en'] as const)('WhatsappConnectCard (%s)', (locale) => {
  const w = MESSAGES[locale].store.settings.general.whatsapp;

  it('muestra título, bajada, "Link directo" y "Copiar link" de messages', () => {
    const { container, getByText } = renderCard(locale);
    expect(getByText(w.title)).toBeTruthy();
    expect(getByText(w.description)).toBeTruthy();
    expect(getByText(w.directLink)).toBeTruthy();
    expect(container.textContent).toContain(w.copyLink);
    expect(container.textContent).not.toContain(w.copied);
  });

  it('muestra el link directo', () => {
    const { container } = renderCard(locale);
    expect(container.textContent).toContain(buildDeepLink('lo-de-mauri'));
  });

  it('aria-label del QR con el subdominio y del botón de copiar', () => {
    const { container } = renderCard(locale);
    const qr = container.querySelector('canvas');
    expect(qr?.getAttribute('aria-label')).toBe(w.qrAriaLabel.replace('{subdomain}', 'lo-de-mauri'));
    expect(container.querySelector(`button[aria-label="${w.copyLinkAriaLabel}"]`)).not.toBeNull();
  });

  it('al copiar escribe el link en el portapapeles y muestra "Copiado" en vez de "Copiar link"', async () => {
    const { container } = renderCard(locale);
    const button = container.querySelector(`button[aria-label="${w.copyLinkAriaLabel}"]`) as HTMLButtonElement;
    fireEvent.click(button);
    await waitFor(() => expect(button.textContent).toContain(w.copied));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(buildDeepLink('lo-de-mauri'));
    expect(button.textContent).not.toContain(w.copyLink);
  });

  it('sin cuota (null) no muestra el contador', () => {
    const { container } = renderCard(locale, null);
    expect(container.textContent).not.toMatch(/\d+ (mensaje|message)/);
  });
});

describe('WhatsappConnectCard: contador con plural', () => {
  it.each([
    [0, '0 mensajes restantes este mes'],
    [1, '1 mensaje restante este mes'],
    [2, '2 mensajes restantes este mes'],
    [37, '37 mensajes restantes este mes'],
  ])('es, %i -> "%s"', (count, expected) => {
    const { container } = renderCard('es', count);
    expect(container.textContent).toContain(expected);
  });

  it.each([
    [0, '0 messages left this month'],
    [1, '1 message left this month'],
    [2, '2 messages left this month'],
    [37, '37 messages left this month'],
  ])('en, %i -> "%s"', (count, expected) => {
    const { container } = renderCard('en', count);
    expect(container.textContent).toContain(expected);
  });

  it('en español 1 no queda en plural ni 0 en singular', () => {
    expect(renderCard('es', 1).container.textContent).not.toContain('1 mensajes');
    cleanup();
    expect(renderCard('es', 0).container.textContent).not.toContain('0 mensaje restante');
  });
});

describe('WhatsappConnectCard: textos en español idénticos a los de antes', () => {
  it('literales originales', () => {
    const { container } = renderCard('es', 3);
    for (const literal of ['Navi en WhatsApp', 'Link directo', 'Copiar link', '3 mensajes restantes este mes']) {
      expect(container.textContent).toContain(literal);
    }
    expect(container.querySelector('button[aria-label="Copiar link de WhatsApp"]')).not.toBeNull();
    expect(container.querySelector('canvas')?.getAttribute('aria-label')).toBe(
      'Código QR para consultar la tienda lo-de-mauri por WhatsApp',
    );
  });
});
