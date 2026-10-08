import { WHATSAPP_DEEP_LINK_BASE } from '@/features/whatsapp-bot/constants/whatsapp.constants';

/** Strips all non-digit characters from a phone string. */
function stripNonDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

/** Builds the WhatsApp deep link for the given store subdomain. */
export function buildDeepLink(subdomain: string): string {
  const rawPhone = process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER ?? '';
  const cleanPhone = stripNonDigits(rawPhone);
  const text = encodeURIComponent(`Hola! Quisiera hacer una consulta sobre ${subdomain}`);
  return `${WHATSAPP_DEEP_LINK_BASE}/${cleanPhone}?text=${text}`;
}
