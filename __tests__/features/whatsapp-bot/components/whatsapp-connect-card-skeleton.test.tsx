/**
 * WhatsappConnectCardSkeleton Tests
 *
 * Like WhatsappConnectCard, its loading state shows nothing when the WhatsApp number is not set,
 * so a store without it does not get a skeleton for a card that never appears.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, cleanup } from '@/__tests__/helpers/render-with-intl';
import { WhatsappConnectCardSkeleton } from '@/features/whatsapp-bot/components/whatsapp-connect-card-skeleton';

const originalNumber = process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER;

afterEach(() => {
  cleanup();
  if (originalNumber === undefined) delete process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER;
  else process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER = originalNumber;
});

describe('WhatsappConnectCardSkeleton', () => {
  it('renders nothing when the WhatsApp number is not set', () => {
    delete process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER;
    const { container } = render(<WhatsappConnectCardSkeleton />);

    expect(container.firstChild).toBeNull();
  });

  it('renders the placeholder blocks when it is set', () => {
    process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER = '5491100000000';
    const { container } = render(<WhatsappConnectCardSkeleton />);

    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(4);
  });
});
